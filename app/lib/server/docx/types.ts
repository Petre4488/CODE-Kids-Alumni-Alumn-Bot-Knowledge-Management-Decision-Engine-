// Zonă: server-only — tipurile de input pentru generatorul DOCX.

export type RichDocBlock =
  | { type: 'heading'; level?: 1 | 2; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'callout'; tone?: 'info' | 'warning' | 'success'; title?: string; text: string }
  | { type: 'table'; headers: string[]; rows: (string | number)[][] }
  | {
      type: 'signature';
      leftRole: string;
      leftName: string;
      rightRole?: string;
      rightName?: string;
    };

export interface RichDocxInput {
  titlu: string;
  subtitlu?: string;
  data: string;
  autor: string;
  departament: string;
  introducere?: string;
  blocks?: RichDocBlock[];
  sectiuni?: { subtitlu: string; continut: string }[];
  incheiere?: string;
}
