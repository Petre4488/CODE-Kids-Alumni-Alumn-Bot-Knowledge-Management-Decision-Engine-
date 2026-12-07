// Zonă: client-only — apelul către `POST /api/pmp`, cu numele acțiunilor tipate.

import type { PmpAction } from './pmp-types';

export function postPmp(action: PmpAction, payload: Record<string, unknown> = {}) {
  return fetch('/api/pmp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  });
}

/** Transformă un task în proiect; la eșec afișează eroarea și întoarce `false`. */
export async function promoteTask(taskId: string): Promise<boolean> {
  try {
    const res = await postPmp('promote_task_to_project', { id: taskId });
    if (res.ok) return true;
    const data: { error?: string } = await res.json().catch(() => ({}));
    alert(`Task-ul nu a fost transformat în proiect: ${data.error || 'eroare de server.'}`);
  } catch {
    alert('Task-ul nu a fost transformat în proiect: serverul nu răspunde.');
  }
  return false;
}
