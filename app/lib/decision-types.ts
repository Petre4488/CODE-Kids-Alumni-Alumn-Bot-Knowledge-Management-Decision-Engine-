// Zonă: shared — tipurile motorului de decizie, folosite de rută și de UI.

export interface SourceDoc {
  title: string;
  department: string | null;
  similarity: number;
}

export interface UsedNote {
  content: string;
  date: string;
}

export interface WebSource {
  title: string;
  url: string;
}

/** Research-ul făcut o singură dată pe sesiune și retrimis de client la fiecare pas. */
export interface ResearchCache {
  docContext: string;
  notesContext: string;
  webContext: string;
  sources: SourceDoc[];
  notesUsed: UsedNote[];
  webSources: WebSource[];
  foundInKb: boolean;
}

export interface IterationHistoryItem {
  step: number;
  aiOutput: string;
  userFeedback?: string;
}
