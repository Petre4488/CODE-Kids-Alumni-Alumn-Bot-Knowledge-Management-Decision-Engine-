'use client';

import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { StatsChart } from './StatsChart';
import { TemplatesModal, DocTemplateItem } from './TemplatesModal';
import { THINKING_MODES, ThinkingMode } from '../lib/model-router';
import { DEPARTMENTS, DepartmentKey, Person, Project } from '../lib/pmp-types';
import type { AiActionPlan, AiDocExport, AiProposedTask } from '../api/ask/route';

const ExcalidrawDiagram = dynamic(
  () => import('./ExcalidrawDiagram').then((mod) => mod.ExcalidrawDiagram),
  {
    ssr: false,
    loading: () => (
      <div className="my-3 flex h-[320px] animate-pulse items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
        Încarc tabla Excalidraw...
      </div>
    ),
  }
);

interface TokenUsage {
  embeddingTokens: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

interface SourceDoc {
  title: string;
  department: string | null;
  similarity: number;
}

interface UsedNote {
  content: string;
  date: string;
}

interface WebSource {
  title: string;
  url: string;
}

interface ModelInfo {
  mode: ThinkingMode;
  deployment: string;
  escalatedReason: string | null;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  noteProposal?: string | null;
  actionPlan?: AiActionPlan | null;
  docExport?: AiDocExport | null;
  planApproved?: boolean;
  planResultText?: string;
  questionAsked?: string;
  usedWeb?: boolean;
  sources?: SourceDoc[];
  notesUsed?: UsedNote[];
  webSources?: WebSource[];
  modelInfo?: ModelInfo;
  usage?: TokenUsage;
}

interface ResearchCache {
  docContext: string;
  notesContext: string;
  webContext: string;
  sources: SourceDoc[];
  notesUsed: UsedNote[];
  webSources: WebSource[];
  foundInKb: boolean;
}

interface DecisionStepRecord {
  id: string;
  step: number;
  aiOutput: string;
  finalSummary?: string | null;
  userFeedback?: string;
  usage: TokenUsage;
}

interface DecisionSession {
  topic: string;
  maxIterations: number;
  webSearch: boolean;
  researchCache: ResearchCache | null;
  needsWebPermission?: boolean;
  permissionMessage?: string;
  steps: DecisionStepRecord[];
}

interface SavedSessionItem {
  id: string;
  title: string;
  department: string | null;
  session_type: 'chat' | 'decision';
  total_tokens: number;
  total_cost_usd: number;
  updated_at: string;
}

interface PromptTemplate {
  id: string;
  label: string;
  category: string;
  body: string;
  suggestedMode?: ThinkingMode;
}

const STARTER_QUESTIONS = [
  'Fă-mi un status update live pe toate departamentele și proiectele active.',
  'Cine din baza de date CRM are skill-uri tehnice sau de organizare și e disponibil?',
  'Care sunt pașii și condițiile pentru alegerea sau demiterea board-ului?',
  'Adaugă task-ul de a crea agenda pentru ședința de Board și propune pașii necesari.',
];

const BUILTIN_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'tpl-pmp-plan',
    label: '✦ Plan Proiect + Task-uri',
    category: 'Execuție',
    suggestedMode: 'analytic',
    body: `Obiectiv: [ce vrem să lansăm / organizăm]
Deadline țintă: [data]
Departamente implicate: [ex: Comunicare, Tehnic, Board]
Constrângeri / Resurse: [buget, oameni disponibili, dependențe]

Propune structura proiectului (nou sau existent) și lista completă de task-uri cu responsabili din CRM și termene intermediare, în format de aprobat (pmp_plan).`,
  },
  {
    id: 'tpl-audit-docs',
    label: '🔍 Audit & Contradicții Documente',
    category: 'Analiză',
    suggestedMode: 'deep',
    body: `Compară procedurile interne despre: [subiectul / regula]
Verifică exclusiv în documentele interne și în Notes:
1. Ce reguli, praguri sau responsabilități sunt definite exact.
2. Dacă există contradicții între documente (ex: Ghid 2026 vs. 2027).
3. Ce lipsește sau e ambiguu și trebuie decis în Board.`,
  },
  {
    id: 'tpl-diagram',
    label: '🗺️ Diagramă Excalidraw',
    category: 'Vizual',
    suggestedMode: 'analytic',
    body: `Construiește o diagramă Mermaid curată pentru: [fluxul / organigrama / procesul]
Cerințe:
- Folosește strict denumirile exacte din documente și CRM.
- Grupează nodurile clar pe etape/departamente (maxim 12-15 noduri).
- Adaugă sub diagramă 3 observații cheie despre blocajele posibile.`,
  },
  {
    id: 'tpl-word-doc',
    label: '📄 Document Word Fundația Progress',
    category: 'Documente',
    suggestedMode: 'analytic',
    body: `Generează un document Word (.docx) pe template-ul Fundația Progress despre: [subiect / raport / minută]
Include secțiuni clare, cifre exacte din CRM/documente și pași următori (bloc doc_export).`,
  },
];

const OUTPUT_MODIFIERS = [
  {
    label: '✦ Plan PMP (Task-uri)',
    snippet: '\n\nGenerează la final un bloc pmp_plan cu proiectul și task-urile concrete pentru aprobare 1-click.',
  },
  {
    label: '📄 Export Word (.docx)',
    snippet: '\n\nGenerează la final un bloc doc_export (fileType: "docx") gata de descărcat pe template-ul Fundația Progress.',
  },
  {
    label: '📊 Export Excel (.xlsx)',
    snippet: '\n\nGenerează la final un bloc doc_export (fileType: "xlsx") cu tabelul structurat pe coloane.',
  },
  {
    label: '🗺️ Diagramă Mermaid',
    snippet: '\n\nInclude o diagramă ```mermaid curată care să vizualizeze structura/fluxul.',
  },
  {
    label: "🔍 Devil's Advocate",
    snippet: '\n\nAtacă ideea critic: arată 3 riscuri reale, unde poate eșua și cum le prevenim.',
  },
  {
    label: '✂️ Ultra-concis',
    snippet: '\n\nRăspunde scurt, strict pe bullet points acționabile, fără introduceri.',
  },
];

const CUSTOM_TEMPLATES_KEY = 'alumn_bot_custom_templates_v1';

function extractTag(rawContent: string, tagName: string): {
  cleanContent: string;
  extracted: string | null;
} {
  const regex = new RegExp(`\\[${tagName}:\\s*([\\s\\S]*?)\\]`);
  const match = rawContent.match(regex);
  if (!match) {
    return { cleanContent: rawContent, extracted: null };
  }
  const cleanContent = rawContent.replace(regex, '').trim();
  return { cleanContent, extracted: match[1].trim() };
}

function extractNoteProposal(rawContent: string): {
  cleanContent: string;
  extracted: string | null;
} {
  const blockRegex = /```\s*note_proposal\s*([\s\S]*?)```/i;
  const blockMatch = rawContent.match(blockRegex);
  if (blockMatch) {
    const cleanContent = rawContent.replace(blockRegex, '').trim();
    const cleanedNote = blockMatch[1].replace(/\*\*/g, '').trim();
    return { cleanContent, extracted: cleanedNote || null };
  }

  const legacy = extractTag(rawContent, 'NOTE_PROPOSAL');
  return {
    cleanContent: legacy.cleanContent,
    extracted: legacy.extracted ? legacy.extracted.replace(/\*\*/g, '').trim() : null,
  };
}

function extractFinalDecisionSummary(rawContent: string): {
  cleanContent: string;
  extracted: string | null;
} {
  const blockRegex = /```\s*final_decision_summary\s*([\s\S]*?)```/i;
  const blockMatch = rawContent.match(blockRegex);
  if (blockMatch) {
    const cleanContent = rawContent.replace(blockRegex, '').trim();
    const cleaned = blockMatch[1].replace(/\*\*/g, '').trim();
    return { cleanContent, extracted: cleaned || null };
  }
  return extractTag(rawContent, 'FINAL_DECISION_SUMMARY');
}
function extractClientDocExport(rawContent: string): {
  cleanContent: string;
  docExport: AiDocExport | null;
} {
  const bareMatch = rawContent.match(
    /(?:```\s*doc_export\s*|(?:\*\*|__)?\bdoc_export\b(?:\*\*|__)?\s*:?\s*)\{/i
  );
  if (!bareMatch || bareMatch.index === undefined) {
    return { cleanContent: rawContent, docExport: null };
  }

  const braceStart = bareMatch.index + bareMatch[0].length - 1;
  let depth = 0;
  let inString = false;
  let escaped = false;
  let endIdx = -1;

  for (let i = braceStart; i < rawContent.length; i++) {
    const ch = rawContent[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else {
      if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          endIdx = i + 1;
          break;
        }
      }
    }
  }

  if (endIdx === -1) return { cleanContent: rawContent, docExport: null };

  try {
    const parsed = JSON.parse(rawContent.slice(braceStart, endIdx));
    if (!parsed || (!parsed.docxData && !parsed.xlsxData)) {
      return { cleanContent: rawContent, docExport: null };
    }
    const trailingFence = rawContent.slice(endIdx).match(/^\s*```/);
    const finalEnd = endIdx + (trailingFence ? trailingFence[0].length : 0);
    const cleanContent = (
      rawContent.slice(0, bareMatch.index) + rawContent.slice(finalEnd)
    ).trim();

    return {
      cleanContent,
      docExport: {
        fileType: parsed.fileType === 'xlsx' ? 'xlsx' : 'docx',
        suggestedTemplateId: parsed.suggestedTemplateId || null,
        fileName: String(parsed.fileName || 'Document_Alumni'),
        docxData: parsed.docxData || undefined,
        xlsxData: parsed.xlsxData || undefined,
      },
    };
  } catch {
    return { cleanContent: rawContent, docExport: null };
  }
}

function renderInlineFormatted(text: string, webSources?: WebSource[]) {
  const tokenRegex =
    /(\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|\[([^\]\n]{3,140})\]|(https?:\/\/[^\s)]+))/g;

  const nodes: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }

    const key = `inl-${match.index}`;

    if (match[2] && match[3]) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-0.5 inline-flex max-w-[260px] items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 align-baseline text-[11px] font-medium text-sky-300 no-underline transition hover:bg-sky-500/20"
        >
          <span className="shrink-0">🔗</span>
          <span className="truncate">{match[2]}</span>
        </a>
      );
    } else if (match[4]) {
      nodes.push(
        <strong key={key} className="font-semibold text-zinc-50">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] text-emerald-300"
        >
          {match[5]}
        </code>
      );
    } else if (match[6]) {
      const refText = match[6].trim();
      const matchedWeb = webSources?.find(
        (w) =>
          w.title.toLowerCase().includes(refText.toLowerCase()) ||
          refText.toLowerCase().includes(w.title.toLowerCase().slice(0, 18))
      );

      if (matchedWeb) {
        nodes.push(
          <a
            key={key}
            href={matchedWeb.url}
            target="_blank"
            rel="noopener noreferrer"
            title={matchedWeb.title}
            className="mx-0.5 inline-flex max-w-[220px] items-center gap-1 rounded-md border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.2 align-baseline text-[10px] font-normal text-sky-300 no-underline hover:bg-sky-500/20"
          >
            <span>🌐</span>
            <span className="truncate">{refText}</span>
          </a>
        );
      } else {
        const isCrm = /crm|pmp|baza de date|snapshot/i.test(refText);
        const isNote = /confirmare|noti[tț]|notes|chat/i.test(refText);
        nodes.push(
          <span
            key={key}
            title={refText}
            className={`mx-0.5 inline-flex max-w-[240px] items-center gap-1 rounded-md border px-1.5 py-0.2 align-baseline text-[10px] font-normal leading-tight ${
              isCrm
                ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-300/85'
                : isNote
                  ? 'border-violet-500/20 bg-violet-500/[0.08] text-violet-300/85'
                  : 'border-white/[0.08] bg-white/[0.04] text-zinc-400'
            }`}
          >
            <span className="shrink-0 opacity-75">
              {isCrm ? '⚡' : isNote ? '📌' : '📄'}
            </span>
            <span className="truncate">{refText}</span>
          </span>
        );
      }
    } else if (match[7]) {
      nodes.push(
        <a
          key={key}
          href={match[7]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-300 underline decoration-sky-500/40 hover:text-sky-200"
        >
          {match[7]}
        </a>
      );
    }

    last = tokenRegex.lastIndex;
  }

  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

function renderFormattedTextBlock(text: string, keyPrefix: string, webSources?: WebSource[]) {
  const lines = text.split('\n');
  return (
    <div key={keyPrefix} className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={`${keyPrefix}-sp-${idx}`} className="h-1" />;

        const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
        if (headingMatch) {
          return (
            <div
              key={`${keyPrefix}-h-${idx}`}
              className="pt-1.5 text-sm font-semibold text-zinc-50"
            >
              {renderInlineFormatted(headingMatch[2], webSources)}
            </div>
          );
        }

        if (/^(surse|surs[aă]|referin[tț]e)/i.test(trimmed)) {
          return (
            <div
              key={`${keyPrefix}-src-${idx}`}
              className="pt-1 text-[11px] leading-relaxed text-zinc-400"
            >
              {renderInlineFormatted(trimmed, webSources)}
            </div>
          );
        }

        const bulletMatch = line.match(/^(\s*)[-*•]\s+(.*)$/);
        if (bulletMatch) {
          const isSub = bulletMatch[1].length >= 2;
          return (
            <div
              key={`${keyPrefix}-li-${idx}`}
              className={`flex gap-2 leading-relaxed ${isSub ? 'pl-5 text-zinc-300' : 'pl-1'}`}
            >
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-500" />
              <div className="min-w-0 flex-1">
                {renderInlineFormatted(bulletMatch[2], webSources)}
              </div>
            </div>
          );
        }

        return (
          <div key={`${keyPrefix}-p-${idx}`} className="leading-relaxed">
            {renderInlineFormatted(line, webSources)}
          </div>
        );
      })}
    </div>
  );
}

function renderMessageContent(content: string, webSources?: WebSource[]) {
  const sanitized = content.replace(/```(mermaid|chart)\s*```/gi, '`$1`');
  const regex = /```(mermaid|chart)\r?\n([\s\S]*?)```/gi;
  const elements: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sanitized)) !== null) {
    const textBefore = sanitized.slice(lastIndex, match.index);
    if (textBefore.trim()) {
      elements.push(renderFormattedTextBlock(textBefore, `txt-${lastIndex}`, webSources));
    }

    const blockType = match[1].toLowerCase();
    const blockBody = match[2].trim();

    if (blockType === 'mermaid' && blockBody) {
      elements.push(<ExcalidrawDiagram key={`exc-${match.index}`} chart={blockBody} />);
    } else if (blockType === 'chart' && blockBody) {
      elements.push(<StatsChart key={`cht-${match.index}`} rawJson={blockBody} />);
    }

    lastIndex = regex.lastIndex;
  }

  const remaining = sanitized.slice(lastIndex);
  if (remaining.trim()) {
    elements.push(renderFormattedTextBlock(remaining, `txt-${lastIndex}`, webSources));
  }

  return elements;
}

interface AlumnBotViewProps {
  initialPrompt?: string | null;
  onInitialPromptConsumed?: () => void;
  compactDrawer?: boolean;
  people?: Person[];
  projects?: Project[];
  onDataMutated?: () => Promise<void>;
  onNavigateTab?: (
    tab: 'dashboard' | 'tasks' | 'workspace' | 'crm' | 'notes' | 'ai'
  ) => void;
}

export function AlumnBotView({
  initialPrompt,
  onInitialPromptConsumed,
  compactDrawer = false,
  people = [],
  projects = [],
  onDataMutated,
  onNavigateTab,
}: AlumnBotViewProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [department, setDepartment] = useState<string>('');
  const [webMode, setWebMode] = useState(false);
  const [decisionMode, setDecisionMode] = useState(false);
  const [thinkingMode, setThinkingMode] = useState<ThinkingMode>('rapid');
  const [autoEscalate, setAutoEscalate] = useState<boolean>(true);
  const [maxIterations, setMaxIterations] = useState<number>(3);
  const [loading, setLoading] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(!compactDrawer);
  const [sessionsList, setSessionsList] = useState<SavedSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const [decisionSession, setDecisionSession] = useState<DecisionSession | null>(null);
  const [stepFeedbackInput, setStepFeedbackInput] = useState('');
  const [editingDecisionNoteId, setEditingDecisionNoteId] = useState<string | null>(null);

  // Notes & Approvals State
  const [savedNotes, setSavedNotes] = useState<Record<string, boolean>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [editingNoteMsgId, setEditingNoteMsgId] = useState<string | null>(null);
  const [approvingMsgId, setApprovingMsgId] = useState<string | null>(null);

  // Word / Excel Templates State
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [docTemplates, setDocTemplates] = useState<DocTemplateItem[]>([]);
  const [selectedExportTpl, setSelectedExportTpl] = useState<Record<string, string>>({});
  const [generatingDocMsgId, setGeneratingDocMsgId] = useState<string | null>(null);
  const [previewDocMsgId, setPreviewDocMsgId] = useState<string | null>(null);
  const [editingDocMsgId, setEditingDocMsgId] = useState<string | null>(null);
  const [docEdits, setDocEdits] = useState<Record<string, AiDocExport>>({});

  function patchDocExport(
    msgId: string,
    base: AiDocExport,
    updater: (prev: AiDocExport) => AiDocExport
  ) {
    setDocEdits((prev) => ({
      ...prev,
      [msgId]: updater(prev[msgId] || base),
    }));
  }

  // Prompt Studio Fullscreen State
  const [promptStudioOpen, setPromptStudioOpen] = useState(false);
  const [customTemplates, setCustomTemplates] = useState<PromptTemplate[]>([]);
  const [savingTplName, setSavingTplName] = useState('');
  const [showSaveTplInput, setShowSaveTplInput] = useState(false);

  // Usage Stats
  const [sessionStats, setSessionStats] = useState({ totalTokens: 0, totalCostUsd: 0 });
  const [allTimeStats, setAllTimeStats] = useState({
    totalTokens: 0,
    totalCostUsd: 0,
    totalPrompts: 0,
  });

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const feedbackTextareaRef = useRef<HTMLTextAreaElement>(null);
  const isSubmittingRef = useRef(false);
  const lastConsumedPromptRef = useRef<string | null>(null);

  useEffect(() => {
    fetch('/api/ask')
      .then((res) => res.json())
      .then((data) => {
        if (data.allTime) setAllTimeStats(data.allTime);
      })
      .catch(() => {});

    fetch('/api/sessions')
      .then((res) => res.json())
      .then((data) => {
        if (data.sessions) setSessionsList(data.sessions);
      })
      .catch(() => {});

    fetch('/api/docs/templates')
      .then((res) => res.json())
      .then((data) => {
        if (data.templates) setDocTemplates(data.templates);
      })
      .catch(() => {});

    try {
      const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
      if (raw) setCustomTemplates(JSON.parse(raw));
    } catch {}
  }, []);

  // Auto-grow main prompt textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  // Auto-grow iteration feedback textarea
  useEffect(() => {
    const el = feedbackTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [stepFeedbackInput]);

  useEffect(() => {
    if (!initialPrompt) {
      lastConsumedPromptRef.current = null;
      return;
    }
    if (lastConsumedPromptRef.current === initialPrompt || isSubmittingRef.current) {
      return;
    }

    lastConsumedPromptRef.current = initialPrompt;
    sendQuestion(initialPrompt);
    onInitialPromptConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, decisionSession, loading]);

  function startNewChat() {
    setActiveSessionId(null);
    setMessages([]);
    setDecisionSession(null);
    setDecisionMode(false);
    setThinkingMode('rapid');
    setSessionStats({ totalTokens: 0, totalCostUsd: 0 });
  }

  async function openSavedSession(sessionId: string) {
    if (loading || loadingSessionId) return;
    setLoadingSessionId(sessionId);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      const data = await res.json();
      if (!res.ok || !data.session) return;

      const s = data.session;
      setActiveSessionId(s.id);
      setDepartment(s.department || '');
      setSessionStats({
        totalTokens: s.total_tokens || 0,
        totalCostUsd: Number(s.total_cost_usd || 0),
      });

      if (s.session_type === 'decision' && s.decision_state) {
        setDecisionSession(s.decision_state);
        setMessages([]);
        setDecisionMode(true);
        setThinkingMode('deep');
      } else {
        const restoredMsgs: Message[] = (data.messages || []).map(
          (m: {
            id: string;
            role: 'user' | 'assistant';
            content: string;
            metadata?: Record<string, unknown>;
          }) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            ...(m.metadata || {}),
          })
        );
        setMessages(restoredMsgs);
        setDecisionSession(null);
        setDecisionMode(false);
        setThinkingMode('rapid');
      }
    } finally {
      isSubmittingRef.current = false;
      setLoadingSessionId(null);
      setLoading(false);
    }
  }

  async function deleteSavedSession(e: React.MouseEvent, sessionId: string) {
    e.stopPropagation();
    const res = await fetch(`/api/sessions/${sessionId}`, { method: 'DELETE' });
    if (res.ok) {
      setSessionsList((prev) => prev.filter((item) => item.id !== sessionId));
      if (activeSessionId === sessionId) startNewChat();
    }
  }

  function startRenamingSession(e: React.MouseEvent, session: SavedSessionItem) {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
  }

  async function saveRenamedSession(sessionId: string) {
    const trimmed = editingTitle.trim();
    setEditingSessionId(null);
    if (!trimmed) return;
    const current = sessionsList.find((item) => item.id === sessionId);
    if (!current || current.title === trimmed) return;

    const res = await fetch(`/api/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: trimmed }),
    });

    if (res.ok) {
      setSessionsList((prev) =>
        prev.map((item) => (item.id === sessionId ? { ...item, title: trimmed } : item))
      );
    }
  }

  function upsertSidebarSession(updated: SavedSessionItem) {
    setSessionsList((prev) => [updated, ...prev.filter((item) => item.id !== updated.id)]);
  }

  function toggleDecisionMode() {
    setDecisionMode((prev) => {
      const next = !prev;
      setThinkingMode(next ? 'deep' : 'rapid');
      return next;
    });
  }

  // Notes helpers (inside component so state is in scope!)
  function updateNoteProposalText(msgId: string, nextText: string) {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, noteProposal: nextText } : m))
    );
  }

  function openManualNoteForMessage(msg: Message) {
    const cleaned = msg.content.replace(/\*\*/g, '').trim();
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, noteProposal: cleaned } : m))
    );
    setEditingNoteMsgId(msg.id);
  }

  function updateDecisionFinalSummary(stepId: string, nextSummary: string) {
    setDecisionSession((prev) =>
      prev
        ? {
            ...prev,
            steps: prev.steps.map((st) =>
              st.id === stepId ? { ...st, finalSummary: nextSummary } : st
            ),
          }
        : null
    );
  }

  async function saveNote(targetId: string, noteContent: string) {
    if (savingNoteId || savedNotes[targetId]) return;
    setSavingNoteId(targetId);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: noteContent }),
      });
      if (res.ok) {
        setSavedNotes((prev) => ({ ...prev, [targetId]: true }));
        setEditingNoteMsgId(null);
        setEditingDecisionNoteId(null);
      }
    } finally {
      setSavingNoteId(null);
    }
  }

  // Prompt Studio custom templates helpers
  function saveCurrentAsTemplate() {
    if (!input.trim() || !savingTplName.trim()) return;
    const nextTpl: PromptTemplate = {
      id: `custom-${Date.now()}`,
      label: savingTplName.trim(),
      category: 'Personal',
      body: input.trim(),
      suggestedMode: thinkingMode,
    };
    const nextList = [nextTpl, ...customTemplates];
    setCustomTemplates(nextList);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(nextList));
    } catch {}
    setSavingTplName('');
    setShowSaveTplInput(false);
  }

  function deleteCustomTemplate(id: string) {
    const nextList = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(nextList);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(nextList));
    } catch {}
  }

  function applyTemplate(tpl: PromptTemplate) {
    setInput(tpl.body);
    if (tpl.suggestedMode) setThinkingMode(tpl.suggestedMode);
  }

  // PMP Action Plan helpers
  function updateMessagePlan(
    msgId: string,
    updater: (plan: AiActionPlan) => AiActionPlan
  ) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.actionPlan ? { ...m, actionPlan: updater(m.actionPlan) } : m
      )
    );
  }

  function updatePlanTask(
    msgId: string,
    taskId: string,
    patch: Partial<AiProposedTask>
  ) {
    updateMessagePlan(msgId, (plan) => ({
      ...plan,
      tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));
  }

  async function handleApprovePlan(msg: Message) {
    if (!msg.actionPlan || approvingMsgId) return;
    const selectedTasks = msg.actionPlan.tasks.filter((t) => t.selected);
    if (selectedTasks.length === 0 && msg.actionPlan.project.mode !== 'new') return;

    setApprovingMsgId(msg.id);
    try {
      const res = await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'execute_ai_plan',
          project: msg.actionPlan.project,
          tasks: selectedTasks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Eroare la salvarea planului.');
        return;
      }

      await onDataMutated?.();

      const parts: string[] = [];
      if (data.createdProjectTitle) parts.push(`proiectul „${data.createdProjectTitle}”`);
      if (data.createdTasksCount > 0) parts.push(`${data.createdTasksCount} task-uri`);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                planApproved: true,
                planResultText: `✓ Creat: ${parts.join(' + ')}`,
              }
            : m
        )
      );
    } finally {
      setApprovingMsgId(null);
    }
  }

  // Word / Excel Download helper
async function handleDownloadDoc(msgId: string, exp: AiDocExport) {
    if (!exp || generatingDocMsgId) return;
    setGeneratingDocMsgId(msgId);
    try {
      const matchingTpls = docTemplates.filter((t) => t.file_type === exp.fileType);
      const chosenTplId =
        selectedExportTpl[msgId] ??
        exp.suggestedTemplateId ??
        matchingTpls[0]?.id ??
        null;

      const res = await fetch('/api/docs/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileType: exp.fileType,
          templateId: chosenTplId,
          fileName: exp.fileName,
          docxData: exp.docxData,
          xlsxData: exp.xlsxData,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Eroare la generarea documentului.');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exp.fileName.replace(/\.(docx|xlsx)$/i, '')}.${exp.fileType}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setGeneratingDocMsgId(null);
    }
  }

  async function runDecisionStep(params: {
    topic: string;
    step: number;
    maxIter: number;
    useWeb: boolean;
    allowNoKbFallback?: boolean;
    existingSession?: DecisionSession | null;
    feedbackForPreviousStep?: string;
  }) {
    const {
      topic,
      step,
      maxIter,
      useWeb,
      allowNoKbFallback = false,
      existingSession = null,
      feedbackForPreviousStep,
    } = params;

    setLoading(true);

    const updatedSteps: DecisionStepRecord[] = existingSession
      ? existingSession.steps.map((s, idx) =>
          idx === existingSession.steps.length - 1 && feedbackForPreviousStep
            ? { ...s, userFeedback: feedbackForPreviousStep }
            : s
        )
      : [];

    try {
      const res = await fetch('/api/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          step,
          maxIterations: maxIter,
          department: department || null,
          webSearch: useWeb,
          thinkingMode,
          allowNoKbFallback,
          researchCache: existingSession?.researchCache || null,
          history: updatedSteps.map((s) => ({
            step: s.step,
            aiOutput: s.aiOutput,
            userFeedback: s.userFeedback,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare în motorul de decizie.');

      const addedTokens = data.usage?.totalTokens ?? 0;
      const addedCostUsd = data.usage?.estimatedCostUsd ?? 0;

      if (data.usage) {
        setSessionStats((prev) => ({
          totalTokens: prev.totalTokens + addedTokens,
          totalCostUsd: prev.totalCostUsd + addedCostUsd,
        }));
      }
      if (data.allTime) setAllTimeStats(data.allTime);

      if (data.needsWebPermission) {
        setDecisionSession({
          topic,
          maxIterations: maxIter,
          webSearch: false,
          researchCache: null,
          needsWebPermission: true,
          permissionMessage: data.message,
          steps: [],
        });
        return;
      }

      const { cleanContent, extracted } = extractFinalDecisionSummary(data.output);

      const newStepRecord: DecisionStepRecord = {
        id: crypto.randomUUID(),
        step,
        aiOutput: cleanContent,
        finalSummary: extracted,
        usage: data.usage,
      };

      const nextDecisionState: DecisionSession = {
        topic,
        maxIterations: maxIter,
        webSearch: useWeb,
        researchCache: data.researchCache,
        needsWebPermission: false,
        steps: [...updatedSteps, newStepRecord],
      };

      setDecisionSession(nextDecisionState);
      setStepFeedbackInput('');

      if (!activeSessionId) {
        const saveRes = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: topic.slice(0, 60),
            department: department || null,
            sessionType: 'decision',
            decisionState: nextDecisionState,
            addedTokens,
            addedCostUsd,
          }),
        });
        const saveData = await saveRes.json();
        if (saveData.session) {
          setActiveSessionId(saveData.session.id);
          upsertSidebarSession(saveData.session);
        }
      } else {
        const patchRes = await fetch(`/api/sessions/${activeSessionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decisionState: nextDecisionState,
            addedTokens,
            addedCostUsd,
          }),
        });
        const patchData = await patchRes.json();
        if (patchData.session) upsertSidebarSession(patchData.session);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'A apărut o eroare.';
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'assistant', content: `⚠️ Eroare Decizie: ${errMsg}` },
      ]);
      setDecisionSession(null);
    } finally {
      setLoading(false);
    }
  }

  async function sendQuestion(
    textToSend?: string,
    forceWeb = false,
    forceChatMode = false
  ) {
    const rawText = (textToSend ?? input).trim();
    if (!rawText || loading || isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    try {
      const triggerWeb = forceWeb || webMode || /^\/web\b/i.test(rawText);
      const cleanPrompt = rawText.replace(/^\/web\b\s*/i, '').trim() || rawText;

      if (decisionMode && !forceChatMode) {
        if (!textToSend) setInput('');
        setActiveSessionId(null);
        setDecisionSession(null);
        await runDecisionStep({
          topic: cleanPrompt,
          step: 0,
          maxIter: maxIterations,
          useWeb: triggerWeb,
        });
        return;
      }

      const displayQuestion =
        triggerWeb && !/^\/web\b/i.test(rawText) ? `/web ${rawText}` : rawText;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content: displayQuestion,
        usedWeb: triggerWeb,
      };

      setMessages((prev) => [...prev, userMsg]);
      if (!textToSend) setInput('');
      setWebMode(false);
      setLoading(true);

      const history = messages.map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: displayQuestion,
          department: department || null,
          webSearch: triggerWeb,
          thinkingMode,
          autoEscalate,
          history,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la procesarea cererii.');

      const { cleanContent, extracted } = extractNoteProposal(data.answer);

      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: cleanContent,
        noteProposal: extracted,
        actionPlan: data.actionPlan || null,
        docExport: data.docExport || null,
        questionAsked: cleanPrompt,
        usedWeb: triggerWeb,
        sources: data.sources,
        notesUsed: data.notesUsed,
        webSources: data.webSources,
        modelInfo: data.modelInfo,
        usage: data.usage,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      const addedTokens = data.usage?.totalTokens ?? 0;
      const addedCostUsd = data.usage?.estimatedCostUsd ?? 0;

      if (data.usage) {
        setSessionStats((prev) => ({
          totalTokens: prev.totalTokens + addedTokens,
          totalCostUsd: prev.totalCostUsd + addedCostUsd,
        }));
      }
      if (data.allTime) setAllTimeStats(data.allTime);

      if (!activeSessionId) {
        const saveRes = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanPrompt.slice(0, 60),
            department: department || null,
            sessionType: 'chat',
            messages: [userMsg, assistantMsg],
            addedTokens,
            addedCostUsd,
          }),
        });
        const saveData = await saveRes.json();
        if (saveData.session) {
          setActiveSessionId(saveData.session.id);
          upsertSidebarSession(saveData.session);
        }
      } else {
        const patchRes = await fetch(`/api/sessions/${activeSessionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [userMsg, assistantMsg],
            addedTokens,
            addedCostUsd,
          }),
        });
        const patchData = await patchRes.json();
        if (patchData.session) upsertSidebarSession(patchData.session);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'A apărut o eroare.';
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'assistant', content: `⚠️ Eroare: ${errMsg}` },
      ]);
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  }

  function convertDecisionToTasks(topic: string, summary: string) {
    setDecisionSession(null);
    setDecisionMode(false);
    setActiveSessionId(null);
    setMessages([]);
    setThinkingMode('analytic');
    sendQuestion(
      `Transformă această decizie aprobată în proiectul potrivit și task-urile concrete cu responsabili și termene (generează planul spre aprobare): ${topic}\n\nRezumat decizie:\n${summary}`,
      false,
      true
    );
  }

  const activeModeMeta = THINKING_MODES[thinkingMode];
  const estimatedPromptTokens = Math.ceil(input.trim().length / 4);

  return (
    <div className="flex h-full overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Sidebar Istoric Chat-uri */}
      {sidebarOpen && !compactDrawer && (
        <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/70">
          <div className="border-b border-zinc-800 p-2.5">
            <button
              type="button"
              onClick={startNewChat}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
            >
              + Chat nou
            </button>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Conversații ({sessionsList.length})
            </p>

            {sessionsList.map((s) => {
              const isActive = activeSessionId === s.id;
              const isEditing = editingSessionId === s.id;

              return (
                <div
                  key={s.id}
                  onClick={() => !isEditing && openSavedSession(s.id)}
                  className={`group flex cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                    isActive
                      ? 'border border-zinc-700 bg-zinc-800 text-zinc-100'
                      : 'border border-transparent text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveRenamedSession(s.id);
                            if (e.key === 'Escape') setEditingSessionId(null);
                          }}
                          className="w-full rounded border border-emerald-500/60 bg-zinc-950 px-1.5 py-0.5 text-xs text-zinc-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => saveRenamedSession(s.id)}
                          className="rounded px-1 text-emerald-400 hover:bg-zinc-700"
                        >
                          ✓
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5">
                          <span>{s.session_type === 'decision' ? '🧠' : '💬'}</span>
                          <span className="truncate font-medium">{s.title}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                          <span>
                            {new Date(s.updated_at).toLocaleDateString('ro-RO', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                          <span>· {s.total_tokens.toLocaleString()} tok</span>
                        </div>
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => startRenamingSession(e, s)}
                        title="Redenumește"
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-700 hover:text-emerald-300"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        onClick={(e) => deleteSavedSession(e, s.id)}
                        title="Șterge"
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-700 hover:text-red-400"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* Zona Chat & Decision Engine */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sub-header Alumn-Bot */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/50 px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {!compactDrawer && (
              <button
                type="button"
                onClick={() => setSidebarOpen((p) => !p)}
                className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-300 hover:bg-zinc-700"
              >
                ☰ Istoric
              </button>
            )}
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Toate departamentele</option>
              <option value="Tehnic">Tehnic</option>
              <option value="Comunicare">Comunicare</option>
              <option value="Comunitati">Comunități</option>
              <option value="Coordonare Judeteana">Coordonare Județeană</option>
              <option value="Board">Board / Management</option>
            </select>

            <button
              type="button"
              onClick={() => setTemplatesModalOpen(true)}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:border-sky-500/50 hover:text-sky-300"
            >
              📄 Template-uri ({docTemplates.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-emerald-400">
              Sesiune: {sessionStats.totalTokens.toLocaleString()} tok ($
              {sessionStats.totalCostUsd.toFixed(4)})
            </span>
            <span className="rounded border border-amber-500/20 bg-amber-500/5 px-2.5 py-1 text-amber-400">
              Total: {allTimeStats.totalTokens.toLocaleString()} tok ($
              {allTimeStats.totalCostUsd.toFixed(4)})
            </span>
          </div>
        </div>

        {/* Mesaje */}
        <main className="flex-1 overflow-y-auto px-4 py-5">
          <div className="mx-auto max-w-3xl space-y-5">
            {loadingSessionId ? (
              <div className="mt-16 animate-pulse text-center text-xs text-zinc-400">
                Încarc conversația...
              </div>
            ) : messages.length === 0 && !decisionSession ? (
              <div className="mt-6 space-y-5 text-center">
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-zinc-100">
                    Alumn-Bot · Conectat la Documente + CRM Live
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Poți cere status update-uri live, genera diagrame Excalidraw / grafice, exporta
                    Word/Excel pe template-urile Fundației, rula decizii iterative sau aproba
                    direct proiecte și task-uri.
                  </p>
                </div>

                <div className="grid gap-2 text-left sm:grid-cols-2">
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendQuestion(q)}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:bg-zinc-900"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const fallbackDoc =
                  msg.role === 'assistant' && !msg.docExport
                    ? extractClientDocExport(msg.content)
                    : { cleanContent: msg.content, docExport: null };
                const displayContent = fallbackDoc.cleanContent;
                const effectiveDocExport =
                  docEdits[msg.id] || msg.docExport || fallbackDoc.docExport;
                const suggestsWeb =
                  msg.role === 'assistant' &&
                  !msg.usedWeb &&
                  msg.content.toLowerCase().includes('/web') &&
                  msg.questionAsked;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-zinc-800 bg-zinc-900 text-zinc-100'
                      }`}
                    >
                      <div>
                        {msg.role === 'user' ? (
                          <div className="whitespace-pre-wrap">{msg.content}</div>
                        ) : (
                          renderMessageContent(displayContent, msg.webSources)
                        )}
                      </div>

                      {/* CARD APROBARE PROIECT & TASK-URI (PMP ACTION PLAN) */}
                      {msg.actionPlan && (
                        <div className="mt-3 overflow-hidden rounded-xl border border-emerald-500/30 bg-zinc-950 text-xs">
                          <div className="flex items-center justify-between border-b border-zinc-800 bg-emerald-500/10 px-3.5 py-2">
                            <span className="font-semibold text-emerald-300">
                              ✦ {msg.actionPlan.summary}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-400">
                              {msg.actionPlan.tasks.filter((t) => t.selected).length}/
                              {msg.actionPlan.tasks.length} selectate
                            </span>
                          </div>

                          {!msg.planApproved && (
                            <div className="space-y-2 border-b border-zinc-800 px-3.5 py-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-zinc-400">Proiect:</span>
                                <div className="flex rounded-lg bg-zinc-900 p-0.5 text-[11px]">
                                  {[
                                    { id: 'new', label: '+ Nou' },
                                    { id: 'existing', label: 'Existent' },
                                    { id: 'none', label: '⚡ Ad-hoc' },
                                  ].map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() =>
                                        updateMessagePlan(msg.id, (pl) => ({
                                          ...pl,
                                          project: {
                                            ...pl.project,
                                            mode: opt.id as 'new' | 'existing' | 'none',
                                          },
                                        }))
                                      }
                                      className={`rounded px-2 py-0.5 font-medium ${
                                        msg.actionPlan!.project.mode === opt.id
                                          ? 'bg-zinc-700 text-white'
                                          : 'text-zinc-500'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {msg.actionPlan.project.mode === 'new' && (
                                <div className="grid gap-1.5 sm:grid-cols-[1fr_130px_auto]">
                                  <input
                                    type="text"
                                    value={msg.actionPlan.project.title}
                                    onChange={(e) =>
                                      updateMessagePlan(msg.id, (pl) => ({
                                        ...pl,
                                        project: { ...pl.project, title: e.target.value },
                                      }))
                                    }
                                    placeholder="Titlu proiect nou..."
                                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-100"
                                  />
                                  <select
                                    value={msg.actionPlan.project.department}
                                    onChange={(e) =>
                                      updateMessagePlan(msg.id, (pl) => ({
                                        ...pl,
                                        project: {
                                          ...pl.project,
                                          department: e.target.value as DepartmentKey,
                                        },
                                      }))
                                    }
                                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
                                  >
                                    {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                                      <option key={k} value={k}>
                                        {DEPARTMENTS[k].label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateMessagePlan(msg.id, (pl) => ({
                                        ...pl,
                                        project: {
                                          ...pl.project,
                                          is_core_team: !pl.project.is_core_team,
                                        },
                                      }))
                                    }
                                    className={`rounded-lg border px-2 py-1 text-[11px] ${
                                      msg.actionPlan.project.is_core_team
                                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                                        : 'border-zinc-700 text-zinc-400'
                                    }`}
                                  >
                                    ✦ Core
                                  </button>
                                </div>
                              )}

                              {msg.actionPlan.project.mode === 'existing' && (
                                <select
                                  value={msg.actionPlan.project.existing_project_id || ''}
                                  onChange={(e) =>
                                    updateMessagePlan(msg.id, (pl) => ({
                                      ...pl,
                                      project: {
                                        ...pl.project,
                                        existing_project_id: e.target.value || null,
                                      },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-200"
                                >
                                  <option value="">Alege proiectul existent...</option>
                                  {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.title} ({DEPARTMENTS[p.department]?.label})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          )}

                          <div className="divide-y divide-zinc-800/80 px-3.5">
                            {msg.actionPlan.tasks.map((t) => (
                              <div
                                key={t.id}
                                className={`py-2 ${t.selected ? '' : 'opacity-45'}`}
                              >
                                <div className="flex items-start gap-2">
                                  <input
                                    type="checkbox"
                                    disabled={Boolean(msg.planApproved)}
                                    checked={t.selected}
                                    onChange={(e) =>
                                      updatePlanTask(msg.id, t.id, {
                                        selected: e.target.checked,
                                      })
                                    }
                                    className="mt-1 h-3.5 w-3.5 accent-emerald-500"
                                  />
                                  <div className="min-w-0 flex-1 space-y-1">
                                    {msg.planApproved ? (
                                      <div className="font-medium text-zinc-200">{t.title}</div>
                                    ) : (
                                      <input
                                        type="text"
                                        value={t.title}
                                        onChange={(e) =>
                                          updatePlanTask(msg.id, t.id, {
                                            title: e.target.value,
                                          })
                                        }
                                        className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 font-medium text-zinc-100 focus:border-zinc-700 focus:bg-zinc-900 focus:outline-none"
                                      />
                                    )}
                                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                                      {!msg.planApproved && people.length > 0 ? (
                                        <select
                                          value={t.assignee_id || ''}
                                          onChange={(e) => {
                                            const nextId = e.target.value || null;
                                            const found = people.find((p) => p.id === nextId);
                                            updatePlanTask(msg.id, t.id, {
                                              assignee_id: nextId,
                                              assignee_name: found?.full_name || null,
                                            });
                                          }}
                                          className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-200"
                                        >
                                          <option value="">Nealocat</option>
                                          {people.map((p) => (
                                            <option key={p.id} value={p.id}>
                                              {p.full_name} ({p.role})
                                            </option>
                                          ))}
                                        </select>
                                      ) : (
                                        <span>👤 {t.assignee_name || 'Nealocat'}</span>
                                      )}
                                      <span className="rounded bg-zinc-800 px-1.5 py-0.5">
                                        {DEPARTMENTS[t.department]?.label || t.department}
                                      </span>
                                      {t.deadline && (
                                        <span className="font-mono">📅 {t.deadline}</span>
                                      )}
                                      {!msg.planApproved && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updatePlanTask(msg.id, t.id, {
                                              needs_pm_sync: !t.needs_pm_sync,
                                            })
                                          }
                                          className={`rounded px-1.5 py-0.5 ${
                                            t.needs_pm_sync
                                              ? 'bg-violet-500/25 text-violet-200'
                                              : 'bg-zinc-800 text-zinc-500'
                                          }`}
                                        >
                                          💬 Vlad PM
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-900/70 px-3.5 py-2">
                            {msg.planApproved ? (
                              <>
                                <span className="font-medium text-emerald-400">
                                  {msg.planResultText || '✓ Adăugat!'}
                                </span>
                                {onNavigateTab && (
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onNavigateTab('tasks')}
                                      className="rounded bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
                                    >
                                      Vezi în Task-uri →
                                    </button>
                                    {msg.actionPlan.project.mode !== 'none' && (
                                      <button
                                        type="button"
                                        onClick={() => onNavigateTab('workspace')}
                                        className="rounded bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
                                      >
                                        Proiecte →
                                      </button>
                                    )}
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="text-[11px] text-zinc-500">
                                  Nu se salvează nimic până nu aprobi
                                </span>
                                <button
                                  type="button"
                                  disabled={approvingMsgId === msg.id}
                                  onClick={() => handleApprovePlan(msg)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
                                >
                                  {approvingMsgId === msg.id
                                    ? 'Salvez...'
                                    : `✓ Aprobă și adaugă (${
                                        msg.actionPlan.tasks.filter((t) => t.selected).length
                                      })`}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* CARD EXPORT WORD (.docx) / EXCEL (.xlsx) */}
                      {/* CARD EXPORT WORD (.docx) / EXCEL (.xlsx) CU PREVIEW & EDITARE */}
                      {effectiveDocExport &&
                        (() => {
                          const exp = effectiveDocExport;
                          const isWord = exp.fileType === 'docx';
                          const matching = docTemplates.filter(
                            (t) => t.file_type === exp.fileType
                          );
                          const chosenId =
                            selectedExportTpl[msg.id] ??
                            exp.suggestedTemplateId ??
                            matching[0]?.id ??
                            '';
                          const isPreviewOpen = previewDocMsgId === msg.id;
                          const isEditingDoc = editingDocMsgId === msg.id;

                          return (
                            <div className="mt-3 overflow-hidden rounded-xl border border-sky-500/30 bg-zinc-950 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-sky-500/10 px-3.5 py-2">
                                <span className="font-semibold text-sky-300">
                                  {isWord
                                    ? '📄 Document Word (.docx)'
                                    : '📊 Fișier Excel (.xlsx)'}{' '}
                                  · {exp.fileName}.{exp.fileType}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[10px] text-zinc-400">
                                    {isWord
                                      ? `${exp.docxData?.blocks?.length || exp.docxData?.sectiuni?.length || 0} blocuri`
                                      : `${exp.xlsxData?.rows?.length || 0} rânduri`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isPreviewOpen && !isEditingDoc) {
                                        setPreviewDocMsgId(null);
                                      } else {
                                        setPreviewDocMsgId(msg.id);
                                        setEditingDocMsgId(null);
                                      }
                                    }}
                                    className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                                      isPreviewOpen && !isEditingDoc
                                        ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                                        : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-white'
                                    }`}
                                  >
                                    {isPreviewOpen && !isEditingDoc ? 'Ascunde' : '👁️ Preview'}
                                  </button>
                                  {isWord && exp.docxData && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isEditingDoc) {
                                          setEditingDocMsgId(null);
                                        } else {
                                          setPreviewDocMsgId(msg.id);
                                          setEditingDocMsgId(msg.id);
                                        }
                                      }}
                                      className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                                        isEditingDoc
                                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                          : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-white'
                                      }`}
                                    >
                                      {isEditingDoc ? '✓ Gata' : '✏️ Editează'}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* ZONA PREVIEW / EDITARE */}
                              {isPreviewOpen && (
                                <div className="max-h-[420px] overflow-y-auto border-b border-zinc-800 bg-[#0D0F14] p-4">
                                  {isWord && exp.docxData ? (
                                    isEditingDoc ? (
                                      <div className="space-y-3">
                                        <div className="grid gap-2 sm:grid-cols-2">
                                          <div>
                                            <label className="mb-1 block text-[10px] text-zinc-500">
                                              Nume fișier
                                            </label>
                                            <input
                                              type="text"
                                              value={exp.fileName}
                                              onChange={(e) =>
                                                patchDocExport(msg.id, exp, (p) => ({
                                                  ...p,
                                                  fileName: e.target.value,
                                                }))
                                              }
                                              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-zinc-100"
                                            />
                                          </div>
                                          <div>
                                            <label className="mb-1 block text-[10px] text-zinc-500">
                                              Titlu document
                                            </label>
                                            <input
                                              type="text"
                                              value={exp.docxData.titlu}
                                              onChange={(e) =>
                                                patchDocExport(msg.id, exp, (p) => ({
                                                  ...p,
                                                  docxData: p.docxData
                                                    ? { ...p.docxData, titlu: e.target.value }
                                                    : undefined,
                                                }))
                                              }
                                              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-zinc-100"
                                            />
                                          </div>
                                        </div>

                                        <div>
                                          <label className="mb-1 block text-[10px] text-zinc-500">
                                            Introducere
                                          </label>
                                          <textarea
                                            rows={3}
                                            value={exp.docxData.introducere || ''}
                                            onChange={(e) =>
                                              patchDocExport(msg.id, exp, (p) => ({
                                                ...p,
                                                docxData: p.docxData
                                                  ? { ...p.docxData, introducere: e.target.value }
                                                  : undefined,
                                              }))
                                            }
                                            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-100"
                                          />
                                        </div>

                                        {exp.docxData.blocks && exp.docxData.blocks.length > 0
                                          ? exp.docxData.blocks.map((blk, bIdx) => (
                                              <div
                                                key={bIdx}
                                                className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5"
                                              >
                                                <div className="text-[10px] font-semibold uppercase text-zinc-500">
                                                  {blk.type}
                                                </div>

                                                {(blk.type === 'heading' ||
                                                  blk.type === 'paragraph' ||
                                                  blk.type === 'callout') && (
                                                  <>
                                                    {blk.type === 'callout' && (
                                                      <input
                                                        type="text"
                                                        value={blk.title || ''}
                                                        placeholder="Titlu casetă..."
                                                        onChange={(e) =>
                                                          patchDocExport(msg.id, exp, (p) => ({
                                                            ...p,
                                                            docxData: p.docxData
                                                              ? {
                                                                  ...p.docxData,
                                                                  blocks: (
                                                                    p.docxData.blocks || []
                                                                  ).map((item, i) =>
                                                                    i === bIdx
                                                                      ? {
                                                                          ...item,
                                                                          title: e.target.value,
                                                                        }
                                                                      : item
                                                                  ),
                                                                }
                                                              : undefined,
                                                          }))
                                                        }
                                                        className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-medium text-zinc-100"
                                                      />
                                                    )}
                                                    <textarea
                                                      rows={blk.type === 'heading' ? 1 : 3}
                                                      value={blk.text || ''}
                                                      onChange={(e) =>
                                                        patchDocExport(msg.id, exp, (p) => ({
                                                          ...p,
                                                          docxData: p.docxData
                                                            ? {
                                                                ...p.docxData,
                                                                blocks: (
                                                                  p.docxData.blocks || []
                                                                ).map((item, i) =>
                                                                  i === bIdx
                                                                    ? {
                                                                        ...item,
                                                                        text: e.target.value,
                                                                      }
                                                                    : item
                                                                ),
                                                              }
                                                            : undefined,
                                                        }))
                                                      }
                                                      className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 leading-relaxed text-zinc-200"
                                                    />
                                                  </>
                                                )}

                                                {blk.type === 'bullets' && (
                                                  <textarea
                                                    rows={4}
                                                    value={(blk.items || []).join('\n')}
                                                    onChange={(e) =>
                                                      patchDocExport(msg.id, exp, (p) => ({
                                                        ...p,
                                                        docxData: p.docxData
                                                          ? {
                                                              ...p.docxData,
                                                              blocks: (
                                                                p.docxData.blocks || []
                                                              ).map((item, i) =>
                                                                i === bIdx
                                                                  ? {
                                                                      ...item,
                                                                      items:
                                                                        e.target.value.split('\n'),
                                                                    }
                                                                  : item
                                                              ),
                                                            }
                                                          : undefined,
                                                      }))
                                                    }
                                                    className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 leading-relaxed text-zinc-200"
                                                  />
                                                )}

                                                {blk.type === 'table' && blk.rows && (
                                                  <div className="space-y-1 overflow-x-auto">
                                                    {blk.rows.map((row, rIdx) => (
                                                      <div key={rIdx} className="flex gap-1">
                                                        {row.map((cell, cIdx) => (
                                                          <input
                                                            key={cIdx}
                                                            type="text"
                                                            value={String(cell ?? '')}
                                                            onChange={(e) =>
                                                              patchDocExport(msg.id, exp, (p) => ({
                                                                ...p,
                                                                docxData: p.docxData
                                                                  ? {
                                                                      ...p.docxData,
                                                                      blocks: (
                                                                        p.docxData.blocks || []
                                                                      ).map((item, i) =>
                                                                        i === bIdx
                                                                          ? {
                                                                              ...item,
                                                                              rows: (
                                                                                item.rows || []
                                                                              ).map((r, ri) =>
                                                                                ri === rIdx
                                                                                  ? r.map(
                                                                                      (c, ci) =>
                                                                                        ci === cIdx
                                                                                          ? e.target
                                                                                              .value
                                                                                          : c
                                                                                    )
                                                                                  : r
                                                                              ),
                                                                            }
                                                                          : item
                                                                      ),
                                                                    }
                                                                  : undefined,
                                                              }))
                                                            }
                                                            className="min-w-[100px] flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200"
                                                          />
                                                        ))}
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            ))
                                          : (exp.docxData.sectiuni || []).map((sec, sIdx) => (
                                              <div
                                                key={sIdx}
                                                className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5"
                                              >
                                                <input
                                                  type="text"
                                                  value={sec.subtitlu}
                                                  onChange={(e) =>
                                                    patchDocExport(msg.id, exp, (p) => ({
                                                      ...p,
                                                      docxData: p.docxData
                                                        ? {
                                                            ...p.docxData,
                                                            sectiuni: (
                                                              p.docxData.sectiuni || []
                                                            ).map((item, i) =>
                                                              i === sIdx
                                                                ? {
                                                                    ...item,
                                                                    subtitlu: e.target.value,
                                                                  }
                                                                : item
                                                            ),
                                                          }
                                                        : undefined,
                                                    }))
                                                  }
                                                  className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-medium text-zinc-100"
                                                />
                                                <textarea
                                                  rows={4}
                                                  value={sec.continut}
                                                  onChange={(e) =>
                                                    patchDocExport(msg.id, exp, (p) => ({
                                                      ...p,
                                                      docxData: p.docxData
                                                        ? {
                                                            ...p.docxData,
                                                            sectiuni: (
                                                              p.docxData.sectiuni || []
                                                            ).map((item, i) =>
                                                              i === sIdx
                                                                ? {
                                                                    ...item,
                                                                    continut: e.target.value,
                                                                  }
                                                                : item
                                                            ),
                                                          }
                                                        : undefined,
                                                    }))
                                                  }
                                                  className="w-full rounded border border-zinc-700 bg-zinc-950 p-2 leading-relaxed text-zinc-200"
                                                />
                                              </div>
                                            ))}

                                        <div>
                                          <label className="mb-1 block text-[10px] text-zinc-500">
                                            Încheiere
                                          </label>
                                          <textarea
                                            rows={2}
                                            value={exp.docxData.incheiere || ''}
                                            onChange={(e) =>
                                              patchDocExport(msg.id, exp, (p) => ({
                                                ...p,
                                                docxData: p.docxData
                                                  ? { ...p.docxData, incheiere: e.target.value }
                                                  : undefined,
                                              }))
                                            }
                                            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-100"
                                          />
                                        </div>
                                      </div>
                                    ) : (
                                      /* PREVIEW STIL PAGINĂ WORD */
                                      <div className="mx-auto max-w-2xl space-y-3 rounded-lg bg-white p-6 text-zinc-900 shadow-inner">
                                        <div className="border-b border-zinc-200 pb-2 text-center text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                                          Antet Template:{' '}
                                          {matching.find((m) => m.id === chosenId)?.name ||
                                            'Fundația Progress'}
                                        </div>

                                        <h4 className="text-base font-bold text-zinc-900">
                                          {exp.docxData.titlu}
                                        </h4>
                                        <p className="border-y border-sky-200 py-1 text-center text-[11px] italic text-sky-700">
                                          Data: {exp.docxData.data} | Responsabil:{' '}
                                          {exp.docxData.autor}
                                        </p>

                                        {exp.docxData.introducere && (
                                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
                                            {exp.docxData.introducere}
                                          </p>
                                        )}

                                        <div className="space-y-3 pt-1">
                                          {exp.docxData.blocks && exp.docxData.blocks.length > 0
                                            ? exp.docxData.blocks.map((blk, idx) => {
                                                if (blk.type === 'heading') {
                                                  return (
                                                    <div
                                                      key={idx}
                                                      className={
                                                        blk.level === 2
                                                          ? 'pt-1 text-xs font-bold text-teal-700'
                                                          : 'border-b border-zinc-200 pb-1 pt-2 text-sm font-bold text-[#1B365D]'
                                                      }
                                                    >
                                                      {blk.text}
                                                    </div>
                                                  );
                                                }
                                                if (blk.type === 'paragraph') {
                                                  return (
                                                    <p
                                                      key={idx}
                                                      className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700"
                                                    >
                                                      {blk.text?.replace(/\*\*/g, '')}
                                                    </p>
                                                  );
                                                }
                                                if (blk.type === 'bullets' && blk.items) {
                                                  return (
                                                    <ul key={idx} className="space-y-1 pl-4 text-xs text-zinc-700">
                                                      {blk.items.map((it, i) => (
                                                        <li key={i} className="list-disc leading-relaxed">
                                                          {it.replace(/\*\*/g, '')}
                                                        </li>
                                                      ))}
                                                    </ul>
                                                  );
                                                }
                                                if (blk.type === 'callout') {
                                                  const toneCls =
                                                    blk.tone === 'warning'
                                                      ? 'border-amber-500 bg-amber-50 text-amber-950'
                                                      : blk.tone === 'success'
                                                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                                                        : 'border-[#1B365D] bg-slate-100 text-slate-900';
                                                  return (
                                                    <div
                                                      key={idx}
                                                      className={`rounded-r-md border-l-4 p-3 text-xs ${toneCls}`}
                                                    >
                                                      {blk.title && (
                                                        <div className="mb-1 text-[11px] font-bold uppercase">
                                                          {blk.title}
                                                        </div>
                                                      )}
                                                      <div className="whitespace-pre-wrap leading-relaxed">
                                                        {blk.text?.replace(/\*\*/g, '')}
                                                      </div>
                                                    </div>
                                                  );
                                                }
                                                if (blk.type === 'table' && blk.rows) {
                                                  return (
                                                    <div key={idx} className="overflow-x-auto">
                                                      <table className="w-full border-collapse text-left text-[11px]">
                                                        {blk.headers && blk.headers.length > 0 && (
                                                          <thead>
                                                            <tr className="bg-[#1B365D] text-white">
                                                              {blk.headers.map((h, i) => (
                                                                <th key={i} className="px-2.5 py-1.5 font-semibold">
                                                                  {h}
                                                                </th>
                                                              ))}
                                                            </tr>
                                                          </thead>
                                                        )}
                                                        <tbody>
                                                          {blk.rows.map((r, rIdx) => (
                                                            <tr
                                                              key={rIdx}
                                                              className={
                                                                rIdx % 2 === 1
                                                                  ? 'border-b border-zinc-200 bg-slate-50'
                                                                  : 'border-b border-zinc-200 bg-white'
                                                              }
                                                            >
                                                              {r.map((cell, cIdx) => (
                                                                <td
                                                                  key={cIdx}
                                                                  className={`px-2.5 py-1.5 ${
                                                                    cIdx === 0 ? 'font-semibold text-zinc-900' : 'text-zinc-700'
                                                                  }`}
                                                                >
                                                                  {String(cell ?? '').replace(/\*\*/g, '')}
                                                                </td>
                                                              ))}
                                                            </tr>
                                                          ))}
                                                        </tbody>
                                                      </table>
                                                    </div>
                                                  );
                                                }
                                                return null;
                                              })
                                            : (exp.docxData.sectiuni || []).map((sec, idx) => (
                                                <div key={idx} className="space-y-1">
                                                  {sec.subtitlu && (
                                                    <div className="border-b border-zinc-200 pb-1 text-xs font-bold text-[#1B365D]">
                                                      {sec.subtitlu}
                                                    </div>
                                                  )}
                                                  <div className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">
                                                    {sec.continut}
                                                  </div>
                                                </div>
                                              ))}
                                        </div>

                                        {exp.docxData.incheiere && (
                                          <p className="whitespace-pre-wrap border-t border-zinc-200 pt-2 text-xs leading-relaxed text-zinc-700">
                                            {exp.docxData.incheiere}
                                          </p>
                                        )}
                                      </div>
                                    )
                                  ) : exp.xlsxData ? (
                                    /* PREVIEW TABEL EXCEL */
                                    <div className="space-y-2">
                                      <div className="font-semibold text-zinc-200">
                                        {exp.xlsxData.titlu} ({exp.xlsxData.data})
                                      </div>
                                      <div className="overflow-x-auto rounded-lg border border-zinc-800">
                                        <table className="w-full text-left text-[11px]">
                                          {exp.xlsxData.headers.length > 0 && (
                                            <thead className="bg-zinc-900 text-zinc-300">
                                              <tr>
                                                {exp.xlsxData.headers.map((h, i) => (
                                                  <th
                                                    key={i}
                                                    className="border-b border-r border-zinc-800 px-2.5 py-1.5 font-medium last:border-r-0"
                                                  >
                                                    {h}
                                                  </th>
                                                ))}
                                              </tr>
                                            </thead>
                                          )}
                                          <tbody className="divide-y divide-zinc-800/80 text-zinc-300">
                                            {exp.xlsxData.rows.map((r, rIdx) => (
                                              <tr key={rIdx} className="hover:bg-white/[0.02]">
                                                {r.map((cell, cIdx) => (
                                                  <td
                                                    key={cIdx}
                                                    className="border-r border-zinc-800/60 px-2.5 py-1.5 last:border-r-0"
                                                  >
                                                    {String(cell ?? '')}
                                                  </td>
                                                ))}
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              )}

                              <div className="space-y-2.5 px-3.5 py-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] text-zinc-400">
                                    Template folosit:
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <select
                                      value={chosenId}
                                      onChange={(e) =>
                                        setSelectedExportTpl((prev) => ({
                                          ...prev,
                                          [msg.id]: e.target.value,
                                        }))
                                      }
                                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-200"
                                    >
                                      {!isWord && (
                                        <option value="">Template standard (fără fișier)</option>
                                      )}
                                      {matching.length === 0 && isWord && (
                                        <option value="">Niciun template .docx încărcat</option>
                                      )}
                                      {matching.map((tpl) => (
                                        <option key={tpl.id} value={tpl.id}>
                                          {tpl.name} ({tpl.category})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => setTemplatesModalOpen(true)}
                                      className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
                                    >
                                      ⚙️
                                    </button>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5">
                                  <span className="truncate text-[11px] text-zinc-500">
                                    {isWord ? exp.docxData?.titlu : exp.xlsxData?.titlu}
                                  </span>

                                  {isWord && matching.length === 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setTemplatesModalOpen(true)}
                                      className="rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white hover:bg-sky-500"
                                    >
                                      + Încarcă template Word
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={generatingDocMsgId === msg.id}
                                      onClick={() => handleDownloadDoc(msg.id, exp)}
                                      className="rounded-lg bg-sky-600 px-3.5 py-1.5 font-medium text-white hover:bg-sky-500 disabled:opacity-40"
                                    >
                                      {generatingDocMsgId === msg.id
                                        ? 'Generez...'
                                        : isWord
                                          ? '📥 Descarcă Word (.docx)'
                                          : '📥 Descarcă Excel (.xlsx)'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                      {/* CUTIE MOV EDITABILĂ: SALVEAZĂ ÎN NOTES */}
                      {msg.noteProposal && (
                        <div className="mt-3 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3.5 text-xs">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-semibold text-violet-300">
                              📌 Propunere Notă (Memorie AI)
                            </span>
                            {!savedNotes[msg.id] && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingNoteMsgId(
                                    editingNoteMsgId === msg.id ? null : msg.id
                                  )
                                }
                                className="rounded px-2 py-0.5 text-[11px] text-violet-200/80 hover:bg-violet-500/20 hover:text-white"
                              >
                                {editingNoteMsgId === msg.id ? '✓ Gata editarea' : '✏️ Editează'}
                              </button>
                            )}
                          </div>

                          {editingNoteMsgId === msg.id ? (
                            <textarea
                              rows={6}
                              value={msg.noteProposal}
                              onChange={(e) =>
                                updateNoteProposalText(msg.id, e.target.value)
                              }
                              className="w-full rounded-lg border border-violet-400/40 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 focus:border-violet-400 focus:outline-none"
                            />
                          ) : (
                            <div className="whitespace-pre-wrap rounded-lg border border-violet-500/15 bg-zinc-950/60 p-2.5 leading-relaxed text-zinc-200">
                              {msg.noteProposal}
                            </div>
                          )}

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-zinc-400">
                              Este decisă? O adaug în Notes?
                            </span>
                            {savedNotes[msg.id] ? (
                              <span className="font-medium text-emerald-400">
                                ✓ Salvat în Notes
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => saveNote(msg.id, msg.noteProposal!)}
                                disabled={savingNoteId === msg.id}
                                className="rounded-lg bg-violet-600 px-3 py-1.5 font-medium text-white hover:bg-violet-500"
                              >
                                {savingNoteId === msg.id ? 'Salvez...' : 'Da, adaugă în Notes'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {suggestsWeb && (
                        <div className="mt-3">
                          <button
                            onClick={() => sendQuestion(msg.questionAsked, true)}
                            disabled={loading}
                            className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25"
                          >
                            🌐 Execută căutarea pe internet (/web)
                          </button>
                        </div>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-3 border-t border-zinc-800 pt-2">
                          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                            Documente interne consultate
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sources.map((s) => (
                              <span
                                key={s.title}
                                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950/80 px-2 py-0.5 text-[10px] text-zinc-400"
                              >
                                <span className="max-w-[200px] truncate">{s.title}</span>
                                <span className="font-mono text-emerald-400">
                                  {(s.similarity * 100).toFixed(0)}%
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {msg.webSources && msg.webSources.length > 0 && (
                        <div className="mt-2.5 border-t border-zinc-800 pt-2">
                          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-sky-400">
                            Surse externe
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.webSources.map((w) => (
                              <a
                                key={w.url}
                                href={w.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex max-w-[260px] items-center gap-1 truncate rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-300 hover:bg-sky-500/20"
                              >
                                <span>🔗</span>
                                <span className="truncate">{w.title}</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Footer Mesaj: Model + Tokeni + Cost + Buton manual Notes */}
                      {msg.role === 'assistant' && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-1.5 font-mono text-[11px] text-zinc-400">
                          {msg.modelInfo && (
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
                              {THINKING_MODES[msg.modelInfo.mode].icon}{' '}
                              {THINKING_MODES[msg.modelInfo.mode].label}
                            </span>
                          )}
                          {msg.usage && (
                            <>
                              <span className="text-emerald-400">
                                {msg.usage.totalTokens.toLocaleString()} tok
                              </span>
                              <span className="text-amber-400/90">
                                · ${msg.usage.estimatedCostUsd.toFixed(5)}
                              </span>
                            </>
                          )}
                          {msg.modelInfo?.escalatedReason && (
                            <span className="text-sky-400">
                              · ↑ {msg.modelInfo.escalatedReason}
                            </span>
                          )}

                          {!msg.noteProposal && !savedNotes[msg.id] && (
                            <button
                              type="button"
                              onClick={() => openManualNoteForMessage(msg)}
                              className="ml-auto rounded border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-sans text-[10px] text-violet-300 transition hover:bg-violet-500/20"
                            >
                              📌 Salvează în Notes
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {/* Sesiune Decizie */}
            {decisionSession && (
              <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-zinc-900/90 p-4">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                  <div>
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                      🧠 SESIUNE DECIZIE ({decisionSession.maxIterations} iterații)
                    </span>
                    <h3 className="mt-1 text-sm font-semibold text-zinc-100">
                      {decisionSession.topic}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="rounded border border-zinc-700 px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800"
                  >
                    Închide
                  </button>
                </div>

                {decisionSession.needsWebPermission && (
                  <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs">
                    <p className="text-zinc-200">{decisionSession.permissionMessage}</p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runDecisionStep({
                            topic: decisionSession.topic,
                            step: 0,
                            maxIter: decisionSession.maxIterations,
                            useWeb: true,
                          })
                        }
                        className="rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white"
                      >
                        🌐 Da, caută online
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runDecisionStep({
                            topic: decisionSession.topic,
                            step: 0,
                            maxIter: decisionSession.maxIterations,
                            useWeb: false,
                            allowNoKbFallback: true,
                          })
                        }
                        className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-zinc-300"
                      >
                        Continuă fără web
                      </button>
                    </div>
                  </div>
                )}

                {decisionSession.steps.map((s, idx) => {
                  const isLastStep = idx === decisionSession.steps.length - 1;
                  const isFinalIteration = s.step === decisionSession.maxIterations;

                  return (
                    <div
                      key={s.id}
                      className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/90 p-3.5"
                    >
                      <div className="flex items-center justify-between border-b border-zinc-800/80 pb-1.5 font-mono text-[11px]">
                        <span className="font-semibold text-amber-400">
                          {s.step === 0
                            ? 'PAS 0 · ÎNTREBĂRI DE ALINIERE'
                            : isFinalIteration
                              ? `ITERAȚIA ${s.step}/${decisionSession.maxIterations} · PROPUNERE FINALĂ`
                              : `ITERAȚIA ${s.step}/${decisionSession.maxIterations} · STRESS-TEST & OPȚIUNI`}
                        </span>
                        <span className="text-zinc-500">
                          {s.usage.totalTokens.toLocaleString()} tok
                        </span>
                      </div>

                      <div className="text-sm leading-relaxed text-zinc-100">
                        {renderMessageContent(
                          s.aiOutput,
                          decisionSession.researchCache?.webSources
                        )}
                      </div>

                      {s.userFeedback && (
                        <div className="whitespace-pre-wrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                          <strong>Input-ul tău:</strong> {s.userFeedback}
                        </div>
                      )}

                      {isLastStep && !isFinalIteration && !loading && (
                        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-xs">
                          <textarea
                            ref={feedbackTextareaRef}
                            rows={2}
                            value={stepFeedbackInput}
                            onChange={(e) => setStepFeedbackInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                if (stepFeedbackInput.trim()) {
                                  runDecisionStep({
                                    topic: decisionSession.topic,
                                    step: s.step + 1,
                                    maxIter: decisionSession.maxIterations,
                                    useWeb: decisionSession.webSearch,
                                    existingSession: decisionSession,
                                    feedbackForPreviousStep: stepFeedbackInput.trim(),
                                  });
                                }
                              }
                            }}
                            placeholder="Răspunsul sau direcția ta pentru iterația următoare... (Enter = trimite · Shift+Enter = rând nou)"
                            className="max-h-[220px] min-h-[56px] w-full resize-none overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
                          />
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={!stepFeedbackInput.trim()}
                              onClick={() =>
                                runDecisionStep({
                                  topic: decisionSession.topic,
                                  step: s.step + 1,
                                  maxIter: decisionSession.maxIterations,
                                  useWeb: decisionSession.webSearch,
                                  existingSession: decisionSession,
                                  feedbackForPreviousStep: stepFeedbackInput.trim(),
                                })
                              }
                              className="rounded-lg bg-violet-600 px-3 py-1.5 font-medium text-white disabled:opacity-40"
                            >
                              Trimite → Iterația {s.step + 1}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runDecisionStep({
                                  topic: decisionSession.topic,
                                  step: s.step + 1,
                                  maxIter: decisionSession.maxIterations,
                                  useWeb: decisionSession.webSearch,
                                  existingSession: decisionSession,
                                })
                              }
                              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-300"
                            >
                              Continuă fără input
                            </button>
                          </div>
                        </div>
                      )}

                      {isLastStep && isFinalIteration && (
                        <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-emerald-300">
                              📌 Rezumat Decizie pentru Notes
                            </span>
                            {!savedNotes[s.id] && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingDecisionNoteId(
                                    editingDecisionNoteId === s.id ? null : s.id
                                  )
                                }
                                className="rounded px-2 py-0.5 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                              >
                                {editingDecisionNoteId === s.id
                                  ? '✓ Gata editarea'
                                  : '✏️ Editează'}
                              </button>
                            )}
                          </div>

                          {editingDecisionNoteId === s.id ? (
                            <textarea
                              rows={6}
                              value={s.finalSummary || `Decizie (${decisionSession.topic})`}
                              onChange={(e) =>
                                updateDecisionFinalSummary(s.id, e.target.value)
                              }
                              className="w-full rounded-lg border border-emerald-400/40 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 focus:outline-none"
                            />
                          ) : (
                            <div className="whitespace-pre-wrap rounded-lg border border-emerald-500/15 bg-zinc-950/60 p-2.5 leading-relaxed text-zinc-200">
                              {s.finalSummary || `Decizie (${decisionSession.topic})`}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                convertDecisionToTasks(
                                  decisionSession.topic,
                                  s.finalSummary || s.aiOutput.slice(0, 1200)
                                )
                              }
                              className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 font-medium text-sky-200 hover:bg-sky-500/30"
                            >
                              ✦ Generează Proiect & Task-uri
                            </button>

                            {savedNotes[s.id] ? (
                              <span className="font-semibold text-emerald-400">
                                ✓ Salvat în Notes
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={savingNoteId === s.id}
                                onClick={() =>
                                  saveNote(
                                    s.id,
                                    s.finalSummary || `Decizie (${decisionSession.topic})`
                                  )
                                }
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
                              >
                                {savingNoteId === s.id
                                  ? 'Salvez...'
                                  : '📌 Salvează în Notes'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {loading && (
              <div className="animate-pulse rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-400">
                {activeModeMeta.icon} Rulez pe {activeModeMeta.label} (Documente + CRM Live)...
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </main>

        {/* Footer Controls */}
        <footer className="border-t border-zinc-800 bg-zinc-900/90 px-4 py-2.5">
          <div className="mx-auto max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/90 px-2.5 py-1.5 text-xs">
              <div className="flex items-center gap-1">
                {(Object.keys(THINKING_MODES) as ThinkingMode[]).map((modeKey) => {
                  const m = THINKING_MODES[modeKey];
                  const isSelected = thinkingMode === modeKey;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      onClick={() => setThinkingMode(modeKey)}
                      className={`rounded-md border px-2 py-0.5 font-medium transition ${
                        isSelected
                          ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                          : 'border-transparent text-zinc-400 hover:bg-zinc-800'
                      }`}
                    >
                      {m.icon} {m.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
                  <input
                    type="checkbox"
                    checked={autoEscalate}
                    onChange={(e) => setAutoEscalate(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Auto-escaladare (⚡→🎯)</span>
                </label>

                <button
                  type="button"
                  onClick={() => setPromptStudioOpen(true)}
                  className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                >
                  ⛶ Prompt Studio
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion();
              }}
              className="rounded-xl border border-zinc-700/90 bg-zinc-950 p-2 focus-within:border-emerald-500/70"
            >
              <textarea
                ref={textareaRef}
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendQuestion();
                  }
                }}
                placeholder="Scrie promptul... (Enter = trimite · Shift+Enter = rând nou · ⛶ pentru Prompt Studio)"
                disabled={loading}
                className="max-h-[180px] min-h-[52px] w-full resize-none overflow-y-auto bg-transparent px-2 py-1 text-xs leading-relaxed text-zinc-100 placeholder-zinc-500 focus:outline-none"
              />

              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWebMode((prev) => !prev)}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                      webMode
                        ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    🌐 /web
                  </button>

                  <button
                    type="button"
                    onClick={toggleDecisionMode}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                      decisionMode
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    🧠 Decizie
                  </button>

                  {decisionMode && (
                    <select
                      value={maxIterations}
                      onChange={(e) => setMaxIterations(Number(e.target.value))}
                      className="rounded-lg border border-amber-500/40 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-amber-300"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} iterații
                        </option>
                      ))}
                    </select>
                  )}

                  {input.trim().length > 0 && (
                    <span className="ml-1 font-mono text-[10px] text-zinc-500">
                      ~{estimatedPromptTokens} tok
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPromptStudioOpen(true)}
                    title="Extinde pe tot ecranul"
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"
                  >
                    ⛶
                  </button>

                  <button
                    type="submit"
                    disabled={loading || !input.trim()}
                    className={`rounded-lg px-4 py-1.5 text-xs font-medium text-white disabled:opacity-40 ${
                      decisionMode
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {decisionMode ? 'Pornește' : 'Trimite'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </footer>
      </div>

      {/* FULLSCREEN PROMPT ENGINEERING STUDIO MODAL */}
      {promptStudioOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0C0F]/95 p-4 backdrop-blur-md">
          <div className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/80 px-5 py-3">
              <div className="flex items-center gap-2.5">
                <span className="text-emerald-400">✦</span>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    Prompt Engineering Studio
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Enter = rând nou · Ctrl + Enter = trimite direct în conversație
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                  {(Object.keys(THINKING_MODES) as ThinkingMode[]).map((modeKey) => {
                    const m = THINKING_MODES[modeKey];
                    return (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => setThinkingMode(modeKey)}
                        className={`rounded px-2 py-1 text-[11px] font-medium ${
                          thinkingMode === modeKey
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {m.icon} {m.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setWebMode((p) => !p)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                    webMode
                      ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  🌐 /web
                </button>

                <button
                  type="button"
                  onClick={toggleDecisionMode}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                    decisionMode
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  🧠 Decizie {decisionMode ? `(${maxIterations}x)` : ''}
                </button>

                <button
                  type="button"
                  onClick={() => setPromptStudioOpen(false)}
                  className="rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  ✕ Închide
                </button>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 md:grid-cols-[270px_1fr]">
              <aside className="space-y-4 overflow-y-auto border-r border-zinc-800 bg-zinc-900/40 p-4 text-xs">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Template-uri Rapide
                  </p>
                  {BUILTIN_PROMPT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 p-2.5 text-left transition hover:border-emerald-500/40 hover:bg-zinc-900"
                    >
                      <div className="font-medium text-zinc-200">{tpl.label}</div>
                      <div className="mt-0.5 text-[10px] text-zinc-500">{tpl.category}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5 border-t border-zinc-800 pt-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Template-urile Mele ({customTemplates.length})
                    </p>
                    <button
                      type="button"
                      disabled={!input.trim()}
                      onClick={() => setShowSaveTplInput((s) => !s)}
                      className="text-[11px] text-emerald-400 hover:underline disabled:opacity-40"
                    >
                      + Salvează
                    </button>
                  </div>

                  {showSaveTplInput && (
                    <div className="flex gap-1 pt-1">
                      <input
                        type="text"
                        autoFocus
                        value={savingTplName}
                        onChange={(e) => setSavingTplName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveCurrentAsTemplate();
                        }}
                        placeholder="Nume template..."
                        className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={saveCurrentAsTemplate}
                        className="rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white"
                      >
                        OK
                      </button>
                    </div>
                  )}

                  {customTemplates.length === 0 ? (
                    <p className="text-[11px] text-zinc-600">
                      Scrie un prompt și apasă „+ Salvează” ca să-l refolosești oricând.
                    </p>
                  ) : (
                    customTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="group flex items-center justify-between gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2 hover:border-zinc-700"
                      >
                        <button
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className="min-w-0 flex-1 truncate text-left font-medium text-zinc-300 hover:text-white"
                        >
                          📌 {tpl.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomTemplate(tpl.id)}
                          className="px-1 text-[10px] text-zinc-500 opacity-0 hover:text-rose-400 group-hover:opacity-100"
                        >
                          ✕
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </aside>

              <div className="flex min-h-0 flex-col p-5">
                <textarea
                  autoFocus
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      setPromptStudioOpen(false);
                      sendQuestion();
                    }
                    if (e.key === 'Escape') {
                      setPromptStudioOpen(false);
                    }
                  }}
                  placeholder="Scrie promptul structurat aici (rol, context, obiective, constrângeri, format)..."
                  className="min-h-0 flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 font-mono text-sm leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] text-zinc-500">Adaugă rapid:</span>
                  {OUTPUT_MODIFIERS.map((mod) => (
                    <button
                      key={mod.label}
                      type="button"
                      onClick={() => setInput((prev) => `${prev}${mod.snippet}`)}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
                    >
                      + {mod.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3 text-xs">
                  <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-400">
                    <span>{input.length} caractere</span>
                    <span>·</span>
                    <span className="text-emerald-400">
                      ~{estimatedPromptTokens} tokeni estimați
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInput('')}
                      className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-400 hover:text-zinc-200"
                    >
                      Golește
                    </button>
                    <button
                      type="button"
                      disabled={loading || !input.trim()}
                      onClick={() => {
                        setPromptStudioOpen(false);
                        sendQuestion();
                      }}
                      className={`rounded-lg px-5 py-1.5 font-medium text-white disabled:opacity-40 ${
                        decisionMode
                          ? 'bg-amber-600 hover:bg-amber-500'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {decisionMode
                        ? '🧠 Pornește Decizia (Ctrl+Enter)'
                        : 'Trimite (Ctrl+Enter)'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WORD / EXCEL TEMPLATES MODAL */}
      {templatesModalOpen && (
        <TemplatesModal
          onClose={() => setTemplatesModalOpen(false)}
          onTemplatesChanged={setDocTemplates}
        />
      )}
    </div>
  );
}