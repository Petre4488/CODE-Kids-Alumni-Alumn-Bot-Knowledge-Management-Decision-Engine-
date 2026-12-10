// Zonă: shared — forma propunerilor AI (plan de task-uri, meet, export de document), folosită de rută și UI.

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

/** Un eveniment existent din Outlook, cu referința scurtă (E1, E2…) pe care o vede modelul. */
export interface CalendarEventRef {
  ref: string;
  eventId: string;
  title: string;
  start: string;
  end: string;
  attendees: string[];
  isAllDay: boolean;
  isOrganizer: boolean;
  isRecurring: boolean;
}

export interface AiMeetingProposal {
  action: 'create' | 'update' | 'delete';
  /** Evenimentul existent, pentru update / delete */
  original?: CalendarEventRef;
  title: string;
  /** Ora României, format YYYY-MM-DDTHH:mm */
  start: string;
  end: string;
  attendees: string[];
  description: string;
  isOnlineMeeting: boolean;
}

/** Un mail din inbox, cu referința scurtă (M1, M2…) pe care o vede modelul. */
export interface MailRef {
  ref: string;
  messageId: string;
  from: string;
  subject: string;
}

export interface AiMailProposal {
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  /** Setat când e răspuns la un mail primit */
  replyTo?: MailRef;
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
