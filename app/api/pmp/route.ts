import { NextRequest, NextResponse } from 'next/server';
import { fetchFullPmpDataset } from '../../lib/live-crm-context';
import type { PmpAction } from '../../lib/pmp-types';
import { getSupabase } from '../../lib/server/clients';
import { createEvent, createPartner, createResource } from '../../lib/server/pmp/crm';
import { importExcel, importGoogleSheet } from '../../lib/server/pmp/import';
import {
  createGeneralNote,
  createPostIt,
  createProjectNote,
  deleteGeneralNote,
  deletePostIt,
  deleteProjectNote,
  toggleNoteAiMemory,
  updateGeneralNote,
  updatePostIt,
  updateProjectNote,
} from '../../lib/server/pmp/notes';
import { ensureCorePerson, updatePersonRole } from '../../lib/server/pmp/people';
import {
  createProject,
  deleteProject,
  promoteTaskToProject,
  updateProject,
} from '../../lib/server/pmp/projects';
import { unknownAction } from '../../lib/server/pmp/responses';
import { batchUpdateTasks, executeAiPlan } from '../../lib/server/pmp/task-bulk';
import {
  approveMilestone,
  createTask,
  deleteTask,
  toggleTaskDone,
  updateTask,
} from '../../lib/server/pmp/tasks';
import type { PmpHandler } from '../../lib/server/pmp/types';

const HANDLERS: Record<PmpAction, PmpHandler> = {
  import_google_sheet: importGoogleSheet,
  import_excel: importExcel,
  update_person_role: updatePersonRole,
  ensure_core_person: ensureCorePerson,
  create_project: createProject,
  update_project: updateProject,
  delete_project: deleteProject,
  promote_task_to_project: promoteTaskToProject,
  execute_ai_plan: executeAiPlan,
  batch_update_tasks: batchUpdateTasks,
  create_task: createTask,
  update_task: updateTask,
  delete_task: deleteTask,
  toggle_task_done: toggleTaskDone,
  approve_milestone: approveMilestone,
  create_project_note: createProjectNote,
  update_project_note: updateProjectNote,
  delete_project_note: deleteProjectNote,
  create_general_note: createGeneralNote,
  update_general_note: updateGeneralNote,
  delete_general_note: deleteGeneralNote,
  toggle_note_ai_memory: toggleNoteAiMemory,
  create_post_it: createPostIt,
  update_post_it: updatePostIt,
  delete_post_it: deletePostIt,
  create_resource: createResource,
  create_event: createEvent,
  create_partner: createPartner,
};

function isPmpAction(action: unknown): action is PmpAction {
  return typeof action === 'string' && Object.hasOwn(HANDLERS, action);
}

export async function GET() {
  try {
    const dataset = await fetchFullPmpDataset();
    return NextResponse.json(dataset);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Eroare la încărcarea datelor PMP.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action: unknown = body.action;
    if (!isPmpAction(action)) return unknownAction();

    // `await` e necesar ca erorile din handler să ajungă în catch-ul de mai jos
    return await HANDLERS[action](body, getSupabase());
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Eroare internă PMP.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
