// Zonă: server-only — contractul intern al acțiunilor din `POST /api/pmp`.

import type { NextResponse } from 'next/server';
import type { getSupabase } from '../clients';

export type Db = ReturnType<typeof getSupabase>;

/** Câmpurile pe care le pot trimite acțiunile. Fiecare handler le normalizează pe ale lui. */
export interface PmpBody {
  id?: string;
  ids?: string[];
  title?: string;
  name?: string;
  full_name?: string;
  description?: string;
  content?: string;
  category?: string;
  tags?: string[];
  department?: string;
  role?: string;
  status?: string;
  type?: string;
  priority?: string;
  color?: string;
  location?: string;
  progress?: number;
  estimated_hours?: number;
  owner_id?: string | null;
  assignee_id?: string | null;
  project_id?: string | null;
  parent_task_id?: string | null;
  blocked_by_id?: string | null;
  blocked_by_project_id?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  deadline?: string | null;
  url_or_ref?: string;
  contact_person?: string;
  contact_info?: string;
  is_core_team?: boolean;
  is_my_task?: boolean;
  is_ai_memory?: boolean;
  needs_pm_sync?: boolean;
  done?: boolean;
  approved?: boolean;
  noteType?: string;
  // import
  sheetUrl?: string;
  targetTable?: string;
  rows?: Record<string, unknown>[];
  // batch & planul AI
  operation?: string;
  projectTitle?: string;
  project?: {
    mode?: string;
    existing_project_id?: string | null;
    title?: string;
    description?: string | null;
    department?: string;
    owner_id?: string | null;
    is_core_team?: boolean;
    needs_pm_sync?: boolean;
    start_date?: string | null;
    deadline?: string | null;
  } | null;
  tasks?: Record<string, unknown>[];
}

export type PmpHandler = (body: PmpBody, supabase: Db) => Promise<NextResponse>;
