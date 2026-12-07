// Zonă: server-only — progresul unui proiect, ponderat după durata task-urilor.

import type { Db } from './types';

export async function recalculateProjectProgress(
  supabase: Db,
  projectId: string | null | undefined
) {
  if (!projectId) return;

  const { data: projTasks } = await supabase
    .from('tasks')
    .select(
      'id, parent_task_id, type, status, is_milestone_approved, start_date, deadline'
    )
    .eq('project_id', projectId);

  const all = projTasks || [];
  const rootItems = all.filter((t) => !t.parent_task_id);

  if (rootItems.length === 0) {
    await supabase
      .from('projects')
      .update({ progress: 0, updated_at: new Date().toISOString() })
      .eq('id', projectId);
    return;
  }

  let totalWeight = 0;
  let completedWeight = 0;
  let latestDeadline: string | null = null;

  for (const item of rootItems) {
    if (item.deadline && (!latestDeadline || item.deadline > latestDeadline)) {
      latestDeadline = item.deadline;
    }

    let weight = 1;
    if (item.start_date && item.deadline && item.deadline >= item.start_date) {
      const [y1, m1, d1] = item.start_date.split('-').map(Number);
      const [y2, m2, d2] = item.deadline.split('-').map(Number);
      const days =
        Math.round(
          (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000
        ) + 1;
      weight = Math.max(1, days);
    }

    totalWeight += weight;

    const isDone =
      item.status === 'done' ||
      (item.type === 'milestone' && Boolean(item.is_milestone_approved));

    if (isDone) {
      completedWeight += weight;
    } else {
      const subs = all.filter((s) => s.parent_task_id === item.id);
      if (subs.length > 0) {
        const doneSubs = subs.filter((s) => s.status === 'done').length;
        completedWeight += weight * (doneSubs / subs.length);
      }
    }
  }

  const computedProgress = Math.min(
    100,
    Math.max(0, Math.round((completedWeight / totalWeight) * 100))
  );

  const projectUpdates: Record<string, unknown> = {
    progress: computedProgress,
    updated_at: new Date().toISOString(),
  };

  const { data: currentProj } = await supabase
    .from('projects')
    .select('deadline')
    .eq('id', projectId)
    .single();

  if (currentProj && !currentProj.deadline && latestDeadline) {
    projectUpdates.deadline = latestDeadline;
  }

  await supabase.from('projects').update(projectUpdates).eq('id', projectId);
}
