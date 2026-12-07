// Zonă: client-only — apelul către `POST /api/pmp`, cu numele acțiunilor tipate.

export type PmpAction =
  | 'import_google_sheet'
  | 'import_excel'
  | 'update_person_role'
  | 'ensure_core_person'
  | 'create_project'
  | 'update_project'
  | 'delete_project'
  | 'promote_task_to_project'
  | 'execute_ai_plan'
  | 'batch_update_tasks'
  | 'create_task'
  | 'update_task'
  | 'delete_task'
  | 'toggle_task_done'
  | 'approve_milestone'
  | 'create_project_note'
  | 'update_project_note'
  | 'delete_project_note'
  | 'create_general_note'
  | 'update_general_note'
  | 'delete_general_note'
  | 'toggle_note_ai_memory'
  | 'create_post_it'
  | 'update_post_it'
  | 'delete_post_it'
  | 'create_resource'
  | 'create_event'
  | 'create_partner';

export function postPmp(action: PmpAction, payload: Record<string, unknown> = {}) {
  return fetch('/api/pmp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  });
}
