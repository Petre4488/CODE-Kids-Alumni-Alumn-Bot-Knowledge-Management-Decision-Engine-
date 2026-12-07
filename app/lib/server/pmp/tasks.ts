// Zonă: server-only — acțiunile pe un singur task (cu sincronizare Outlook).

import { NextResponse } from 'next/server';
import { deleteOutlookEvent, syncTaskToOutlook } from '../../outlook-graph';
import { normalizeDepartment, TaskItem } from '../../pmp-types';
import { recalculateProjectProgress } from './progress';
import type { PmpHandler } from './types';

export const createTask: PmpHandler = async (body, supabase) => {
  const { data: created, error } = await supabase
    .from('tasks')
    .insert({
      project_id: body.project_id || null,
      parent_task_id: body.parent_task_id || null,
      title: String(body.title || '').trim(),
      description: body.description || null,
      type: body.type === 'milestone' ? 'milestone' : 'task',
      status: body.status || 'todo',
      priority: body.priority || 'medium',
      estimated_hours: Number(body.estimated_hours ?? 2),
      blocked_by_id: body.blocked_by_id || null,
      is_my_task: Boolean(body.is_my_task),
      needs_pm_sync: Boolean(body.needs_pm_sync),
      assignee_id: body.assignee_id || null,
      department: normalizeDepartment(body.department),
      start_date: body.start_date || null,
      deadline: body.deadline || null,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (created) {
    await syncTaskToOutlook(created as TaskItem);
    await recalculateProjectProgress(supabase, created.project_id);
  }
  return NextResponse.json({ ok: true });
};

export const updateTask: PmpHandler = async (body, supabase) => {
  const { data: before } = await supabase
    .from('tasks')
    .select('project_id')
    .eq('id', body.id)
    .single();

  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = String(body.title).trim();
  if (body.description !== undefined) updates.description = body.description || null;
  if (body.project_id !== undefined) updates.project_id = body.project_id || null;
  if (body.parent_task_id !== undefined) updates.parent_task_id = body.parent_task_id || null;
  if (body.type !== undefined) updates.type = body.type === 'milestone' ? 'milestone' : 'task';
  if (body.priority !== undefined) updates.priority = body.priority;
  if (body.estimated_hours !== undefined) {
    updates.estimated_hours = Math.max(0.5, Number(body.estimated_hours));
  }
  if (body.blocked_by_id !== undefined) updates.blocked_by_id = body.blocked_by_id || null;
  if (body.status !== undefined) {
    updates.status = body.status;
    updates.completed_at = body.status === 'done' ? new Date().toISOString() : null;
  }
  if (body.assignee_id !== undefined) updates.assignee_id = body.assignee_id || null;
  if (body.department !== undefined) updates.department = normalizeDepartment(body.department);
  if (body.start_date !== undefined) updates.start_date = body.start_date || null;
  if (body.deadline !== undefined) updates.deadline = body.deadline || null;
  if (body.is_my_task !== undefined) updates.is_my_task = Boolean(body.is_my_task);
  if (body.needs_pm_sync !== undefined) updates.needs_pm_sync = Boolean(body.needs_pm_sync);

  const { data: updated, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', body.id)
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (updated) {
    await syncTaskToOutlook(updated as TaskItem);
    await recalculateProjectProgress(supabase, updated.project_id);
    if (before?.project_id && before.project_id !== updated.project_id) {
      await recalculateProjectProgress(supabase, before.project_id);
    }
  }
  return NextResponse.json({ ok: true });
};

export const deleteTask: PmpHandler = async (body, supabase) => {
  const { data: existing } = await supabase
    .from('tasks')
    .select('project_id, outlook_event_id')
    .eq('id', body.id)
    .single();

  const { error } = await supabase.from('tasks').delete().eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await deleteOutlookEvent(existing?.outlook_event_id);
  await recalculateProjectProgress(supabase, existing?.project_id);
  return NextResponse.json({ ok: true });
};

export const toggleTaskDone: PmpHandler = async (body, supabase) => {
  const done = Boolean(body.done);
  const { data: updated, error } = await supabase
    .from('tasks')
    .update({
      status: done ? 'done' : 'todo',
      completed_at: done ? new Date().toISOString() : null,
    })
    .eq('id', body.id)
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (updated) {
    await syncTaskToOutlook(updated as TaskItem);
    await recalculateProjectProgress(supabase, updated.project_id);
  }
  return NextResponse.json({ ok: true });
};

export const approveMilestone: PmpHandler = async (body, supabase) => {
  const approved = Boolean(body.approved);
  const { data: updated, error } = await supabase
    .from('tasks')
    .update({
      is_milestone_approved: approved,
      status: approved ? 'done' : 'waiting_review',
      completed_at: approved ? new Date().toISOString() : null,
    })
    .eq('id', body.id)
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (updated) {
    await syncTaskToOutlook(updated as TaskItem);
    await recalculateProjectProgress(supabase, updated.project_id);
  }
  return NextResponse.json({ ok: true });
};
