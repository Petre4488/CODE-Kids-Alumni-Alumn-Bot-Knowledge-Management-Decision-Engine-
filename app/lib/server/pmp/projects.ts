// Zonă: server-only — acțiunile pe proiecte.

import { NextResponse } from 'next/server';
import { normalizeDepartment } from '../../pmp-types';
import { recalculateProjectProgress } from './progress';
import { deleteProjectIfEmpty } from './rollback';
import type { PmpHandler } from './types';

export const createProject: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('projects').insert({
    title: String(body.title || '').trim(),
    description: body.description || null,
    department: normalizeDepartment(body.department),
    owner_id: body.owner_id || null,
    status: body.status || 'active',
    progress: Number(body.progress || 0),
    is_core_team: Boolean(body.is_core_team),
    needs_pm_sync: Boolean(body.needs_pm_sync),
    blocked_by_project_id: body.blocked_by_project_id || null,
    start_date: body.start_date || null,
    deadline: body.deadline || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const updateProject: PmpHandler = async (body, supabase) => {
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (body.title !== undefined) updates.title = String(body.title).trim();
  if (body.description !== undefined) updates.description = body.description || null;
  if (body.department !== undefined) updates.department = normalizeDepartment(body.department);
  if (body.owner_id !== undefined) updates.owner_id = body.owner_id || null;
  if (body.status !== undefined) updates.status = body.status;
  if (body.is_core_team !== undefined) updates.is_core_team = Boolean(body.is_core_team);
  if (body.needs_pm_sync !== undefined) updates.needs_pm_sync = Boolean(body.needs_pm_sync);
  if (body.blocked_by_project_id !== undefined) {
    updates.blocked_by_project_id = body.blocked_by_project_id || null;
  }
  if (body.progress !== undefined) {
    updates.progress = Math.min(100, Math.max(0, Number(body.progress)));
  }
  if (body.start_date !== undefined) updates.start_date = body.start_date || null;
  if (body.deadline !== undefined) updates.deadline = body.deadline || null;

  const { error } = await supabase.from('projects').update(updates).eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const deleteProject: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('projects').delete().eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const promoteTaskToProject: PmpHandler = async (body, supabase) => {
  const { data: task, error: fetchErr } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', body.id)
    .single();

  if (fetchErr || !task) {
    return NextResponse.json({ error: 'Task negăsit.' }, { status: 404 });
  }

  const { data: newProj, error: projErr } = await supabase
    .from('projects')
    .insert({
      title: task.title,
      description: task.description || null,
      department: normalizeDepartment(task.department),
      owner_id: task.assignee_id || null,
      status: task.status === 'done' ? 'completed' : 'active',
      progress: task.status === 'done' ? 100 : 0,
      is_core_team: Boolean(task.is_my_task),
      needs_pm_sync: Boolean(task.needs_pm_sync),
      start_date: task.start_date || null,
      deadline: task.deadline || null,
    })
    .select('*')
    .single();

  if (projErr || !newProj) {
    return NextResponse.json(
      { error: projErr?.message || 'Eroare la crearea proiectului.' },
      { status: 500 }
    );
  }

  const { error: moveErr } = await supabase
    .from('tasks')
    .update({ project_id: newProj.id })
    .eq('id', task.id);
  if (moveErr) {
    await deleteProjectIfEmpty(supabase, newProj.id);
    return NextResponse.json({ error: moveErr.message }, { status: 500 });
  }

  const { error: subsErr } = await supabase
    .from('tasks')
    .update({ project_id: newProj.id, parent_task_id: null })
    .eq('parent_task_id', task.id);
  if (subsErr) {
    await supabase.from('tasks').update({ project_id: task.project_id }).eq('id', task.id);
    await deleteProjectIfEmpty(supabase, newProj.id);
    return NextResponse.json({ error: subsErr.message }, { status: 500 });
  }

  await recalculateProjectProgress(supabase, newProj.id);
  return NextResponse.json({ ok: true, project: newProj });
};
