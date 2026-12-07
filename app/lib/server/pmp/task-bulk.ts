// Zonă: server-only — mai multe task-uri odată: planul aprobat din Alumn-Bot și acțiunile în masă.

import { NextResponse } from 'next/server';
import { deleteOutlookEvent, syncTaskToOutlook } from '../../outlook-graph';
import { normalizeDepartment, TaskItem } from '../../pmp-types';
import { recalculateProjectProgress } from './progress';
import { deleteProjectIfEmpty } from './rollback';
import type { PmpHandler } from './types';

export const executeAiPlan: PmpHandler = async (body, supabase) => {
  const projectSpec = body.project || null;
  const proposedTasks: Record<string, unknown>[] = Array.isArray(body.tasks)
    ? body.tasks
    : [];

  let targetProjectId: string | null = null;
  let createdProjectTitle: string | null = null;

  if (projectSpec?.mode === 'new' && String(projectSpec.title || '').trim()) {
    const { data: createdProj, error: pErr } = await supabase
      .from('projects')
      .insert({
        title: String(projectSpec.title).trim(),
        description: projectSpec.description ? String(projectSpec.description).trim() : null,
        department: normalizeDepartment(String(projectSpec.department || 'Board')),
        owner_id: projectSpec.owner_id || null,
        status: 'active',
        progress: 0,
        is_core_team: Boolean(projectSpec.is_core_team),
        needs_pm_sync: Boolean(projectSpec.needs_pm_sync),
        start_date: projectSpec.start_date || null,
        deadline: projectSpec.deadline || null,
      })
      .select('*')
      .single();

    if (pErr || !createdProj) {
      return NextResponse.json(
        { error: pErr?.message || 'Nu am putut crea proiectul propus.' },
        { status: 500 }
      );
    }
    targetProjectId = createdProj.id;
    createdProjectTitle = createdProj.title;
  } else if (projectSpec?.mode === 'existing' && projectSpec.existing_project_id) {
    targetProjectId = String(projectSpec.existing_project_id);
  }

  let createdTasksCount = 0;
  const touchedProjectIds = new Set<string>();
  if (targetProjectId) touchedProjectIds.add(targetProjectId);

  for (const item of proposedTasks) {
    const tTitle = String(item.title || '').trim();
    if (!tTitle) continue;

    const itemProjId =
      item.project_id !== undefined
        ? (item.project_id as string | null)
        : targetProjectId;

    if (itemProjId) touchedProjectIds.add(itemProjId);

    const { data: createdTask, error: tErr } = await supabase
      .from('tasks')
      .insert({
        project_id: itemProjId || null,
        parent_task_id: null,
        title: tTitle,
        description: item.description ? String(item.description).trim() : null,
        type: item.type === 'milestone' ? 'milestone' : 'task',
        status: 'todo',
        priority: ['low', 'medium', 'high', 'urgent'].includes(String(item.priority))
          ? String(item.priority)
          : 'medium',
        estimated_hours: Math.max(0.5, Number(item.estimated_hours ?? 2)),
        blocked_by_id: null,
        is_my_task: Boolean(item.is_my_task),
        needs_pm_sync: Boolean(item.needs_pm_sync),
        assignee_id: item.assignee_id || null,
        department: normalizeDepartment(
          String(item.department || projectSpec?.department || 'Board')
        ),
        start_date: item.start_date || null,
        deadline: item.deadline || null,
      })
      .select('*')
      .single();

    if (!tErr && createdTask) {
      createdTasksCount++;
      await syncTaskToOutlook(createdTask as TaskItem);
    }
  }

  for (const pid of touchedProjectIds) {
    await recalculateProjectProgress(supabase, pid);
  }

  return NextResponse.json({
    ok: true,
    projectId: targetProjectId,
    createdProjectTitle,
    createdTasksCount,
  });
};

export const batchUpdateTasks: PmpHandler = async (body, supabase) => {
  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  const operation: string = String(body.operation || '');
  if (ids.length === 0) {
    return NextResponse.json({ error: 'Niciun task selectat.' }, { status: 400 });
  }

  const { data: existingTasks, error: readErr } = await supabase
    .from('tasks')
    .select('*')
    .in('id', ids);
  if (readErr) return NextResponse.json({ error: readErr.message }, { status: 500 });
  const list = (existingTasks as TaskItem[]) || [];
  const affectedProjectIds = new Set<string>(
    list.map((t) => t.project_id).filter((id): id is string => Boolean(id))
  );

  if (operation === 'done') {
    const { error } = await supabase
      .from('tasks')
      .update({ status: 'done', completed_at: new Date().toISOString() })
      .in('id', ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else if (operation === 'today' || operation === 'tomorrow') {
    const offset = operation === 'tomorrow' ? 86400000 : 0;
    const targetDate = new Date(Date.now() + offset).toISOString().slice(0, 10);
    const { error } = await supabase
      .from('tasks')
      .update({ start_date: targetDate, deadline: targetDate })
      .in('id', ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else if (operation === 'pm_sync') {
    const { error } = await supabase.from('tasks').update({ needs_pm_sync: true }).in('id', ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else if (operation === 'delete') {
    const { error } = await supabase.from('tasks').delete().in('id', ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // Outlook abia după ștergerea din DB: dacă ea eșuează, evenimentele rămân
    for (const t of list) {
      await deleteOutlookEvent(t.outlook_event_id);
    }
  } else if (operation === 'group_project') {
    const projTitle = String(body.projectTitle || 'Proiect Nou').trim();
    const dept = normalizeDepartment(body.department || list[0]?.department || 'Board');
    const { data: newProj, error: pErr } = await supabase
      .from('projects')
      .insert({
        title: projTitle,
        department: dept,
        status: 'active',
        progress: 0,
        is_core_team: Boolean(body.is_core_team),
        start_date: new Date().toISOString().slice(0, 10),
      })
      .select('*')
      .single();

    if (pErr || !newProj) {
      return NextResponse.json(
        { error: pErr?.message || 'Eroare la crearea proiectului.' },
        { status: 500 }
      );
    }
    const { error: moveErr } = await supabase
      .from('tasks')
      .update({ project_id: newProj.id })
      .in('id', ids);
    if (moveErr) {
      // nu lăsăm în urmă un proiect gol
      await deleteProjectIfEmpty(supabase, newProj.id);
      return NextResponse.json({ error: moveErr.message }, { status: 500 });
    }
    affectedProjectIds.add(newProj.id);
  }

  for (const pid of affectedProjectIds) {
    await recalculateProjectProgress(supabase, pid);
  }

  return NextResponse.json({ ok: true });
};
