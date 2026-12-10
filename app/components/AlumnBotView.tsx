'use client';

import { useRef, useEffect } from 'react';
import type { Person, Project } from '../lib/pmp-types';
import { THINKING_MODES } from '../lib/model-router';
import { TemplatesModal } from './TemplatesModal';
import { useChatCore } from '../hooks/useChatCore';
import { useChatSessions } from '../hooks/useChatSessions';
import { useChatNotes } from '../hooks/useChatNotes';
import { useActionPlans } from '../hooks/useActionPlans';
import { useDocExports } from '../hooks/useDocExports';
import { useCustomTemplates } from '../hooks/useCustomTemplates';
import { useDecisionEngine } from '../hooks/useDecisionEngine';
import { useAskChat } from '../hooks/useAskChat';
import { useMeetingProposals } from '../hooks/useMeetingProposals';
import { SessionSidebar } from './alumnbot/SessionSidebar';
import { ChatHeader } from './alumnbot/ChatHeader';
import { ChatEmptyState } from './alumnbot/ChatEmptyState';
import { MessageBubble } from './alumnbot/MessageBubble';
import { DecisionSessionPanel } from './alumnbot/DecisionSessionPanel';
import { ChatComposer } from './alumnbot/ChatComposer';
import { PromptStudioModal } from './alumnbot/PromptStudioModal';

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
  const core = useChatCore();
  const sessions = useChatSessions(core, compactDrawer);
  const notes = useChatNotes(core);
  const plans = useActionPlans(core, onDataMutated);
  const meetings = useMeetingProposals(core, onDataMutated);
  const docs = useDocExports();
  const studio = useCustomTemplates(core);
  const decision = useDecisionEngine(core);
  const ask = useAskChat(core, decision);
  const {
    messages,
    input,
    thinkingMode,
    loading,
    decisionSession,
    stepFeedbackInput,
    isSubmittingRef,
  } = core;
  const {
    sidebarOpen,
    loadingSessionId,
  } = sessions;
  const {
    templatesModalOpen,
    setTemplatesModalOpen,
    setDocTemplates,
  } = docs;
  const {
    promptStudioOpen,
  } = studio;
  const {
    sendQuestion,
  } = ask;

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const feedbackTextareaRef = useRef<HTMLTextAreaElement>(null);
  const lastConsumedPromptRef = useRef<string | null>(null);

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

  const activeModeMeta = THINKING_MODES[thinkingMode];
  const estimatedPromptTokens = Math.ceil(input.trim().length / 4);

  return (
    <div className="flex h-full overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Sidebar Istoric Chat-uri */}
      {sidebarOpen && !compactDrawer && (
        <SessionSidebar core={core} sessions={sessions} />
      )}

      {/* Zona Chat & Decision Engine */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sub-header Alumn-Bot */}
        <ChatHeader
          compactDrawer={compactDrawer}
          core={core}
          sessions={sessions}
          docs={docs}
        />

        {/* Mesaje */}
        <main className="flex-1 overflow-y-auto px-4 py-5">
          <div className="mx-auto max-w-3xl space-y-5">
            {loadingSessionId ? (
              <div className="mt-16 animate-pulse text-center text-xs text-zinc-400">
                Încarc conversația...
              </div>
            ) : messages.length === 0 && !decisionSession ? (
              <ChatEmptyState ask={ask} />
            ) : (
              messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  msg={msg}
                  people={people}
                  projects={projects}
                  onNavigateTab={onNavigateTab}
                  core={core}
                  notes={notes}
                  plans={plans}
                  docs={docs}
                  ask={ask}
                  meetings={meetings}
                />
              ))
            )}

            {/* Sesiune Decizie */}
            {decisionSession && (
              <DecisionSessionPanel
                decisionSession={decisionSession}
                feedbackTextareaRef={feedbackTextareaRef}
                core={core}
                notes={notes}
                decision={decision}
                ask={ask}
              />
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
        <ChatComposer
          textareaRef={textareaRef}
          estimatedPromptTokens={estimatedPromptTokens}
          core={core}
          studio={studio}
          ask={ask}
        />
      </div>

      {/* FULLSCREEN PROMPT ENGINEERING STUDIO MODAL */}
      {promptStudioOpen && (
        <PromptStudioModal
          estimatedPromptTokens={estimatedPromptTokens}
          core={core}
          studio={studio}
          ask={ask}
        />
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
