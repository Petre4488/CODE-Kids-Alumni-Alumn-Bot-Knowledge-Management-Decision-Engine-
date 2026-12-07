// Zonă: shared — forma propunerilor AI (plan de task-uri, export de document), folosită de rută și UI.

import type { DepartmentKey, PriorityKey } from './pmp-types';

export interface AiProposedTask {
  id: string;
  selected: boolean;
  title: string;
  description: string | null;
  type: 'task' | 'milestone';
  department: DepartmentKey;
  assignee_id: string | null;
  assignee_name: string | null;
  priority: PriorityKey;
  estimated_hours: number;
  start_date: string | null;
  deadline: string | null;
  is_my_task: boolean;
  needs_pm_sync: boolean;
}

export interface AiProposedProject {
  mode: 'none' | 'existing' | 'new';
  existing_project_id: string | null;
  title: string;
  description: string | null;
  department: DepartmentKey;
  owner_id: string | null;
  owner_name: string | null;
  is_core_team: boolean;
  needs_pm_sync: boolean;
  start_date: string | null;
  deadline: string | null;
}

export interface AiActionPlan {
  summary: string;
  project: AiProposedProject;
  tasks: AiProposedTask[];
}

export interface AiDocExport {
  fileType: 'docx' | 'xlsx';
  suggestedTemplateId: string | null;
  fileName: string;
  docxData?: {
    titlu: string;
    subtitlu?: string;
    data: string;
    autor: string;
    departament: string;
    introducere?: string;
    blocks?: {
      type: 'heading' | 'paragraph' | 'bullets' | 'callout' | 'table' | 'signature';
      level?: 1 | 2;
      text?: string;
      items?: string[];
      tone?: 'info' | 'warning' | 'success';
      title?: string;
      headers?: string[];
      rows?: (string | number)[][];
      leftRole?: string;
      leftName?: string;
      rightRole?: string;
      rightName?: string;
    }[];
    sectiuni?: { subtitlu: string; continut: string }[];
    incheiere?: string;
    campuri_extra?: Record<string, string>;
  };
  xlsxData?: {
    titlu: string;
    data: string;
    autor: string;
    departament: string;
    observatii?: string;
    headers: string[];
    rows: (string | number)[][];
    campuri_extra?: Record<string, string>;
  };
}
