'use client';

// Un mesaj din chat, cu cardurile atașate (plan, export, notă, surse).

import type { Person, Project } from '../../lib/pmp-types';
import type { MainTab } from '../../lib/ui-types';
import { extractClientDocExport } from '../../lib/ai-output-parsers';
import { renderMessageContent } from './MessageContent';
import type { Message } from './types';
import type { ChatCore } from '../../hooks/useChatCore';
import type { ChatNotes } from '../../hooks/useChatNotes';
import type { ActionPlans } from '../../hooks/useActionPlans';
import type { DocExports } from '../../hooks/useDocExports';
import type { AskChat } from '../../hooks/useAskChat';
import type { MeetingProposals } from '../../hooks/useMeetingProposals';
import { ActionPlanCard } from './ActionPlanCard';
import { DocExportCard } from './DocExportCard';
import { MeetingProposalCard } from './MeetingProposalCard';
import { MailProposalCard } from './MailProposalCard';
import { NoteProposalCard } from './NoteProposalCard';
import { MessageMeta } from './MessageMeta';

interface MessageBubbleProps {
  msg: Message;
  people: Person[];
  projects: Project[];
  onNavigateTab?: (tab: MainTab) => void;
  core: ChatCore;
  notes: ChatNotes;
  plans: ActionPlans;
  docs: DocExports;
  ask: AskChat;
  meetings: MeetingProposals;
}

export function MessageBubble({ msg, people, projects, onNavigateTab, core, notes, plans, docs, ask, meetings }: MessageBubbleProps) {
  const {
    loading,
  } = core;
  const {
    docEdits,
  } = docs;
  const {
    sendQuestion,
  } = ask;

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
          <ActionPlanCard
            msg={msg}
            people={people}
            projects={projects}
            onNavigateTab={onNavigateTab}
            plans={plans}
          />
        )}

        {msg.meetingProposal && (
          <MeetingProposalCard msg={msg} proposal={msg.meetingProposal} meetings={meetings} />
        )}

        {/* CARD EXPORT WORD (.docx) / EXCEL (.xlsx) CU PREVIEW & EDITARE */}
        {msg.mailProposal && <MailProposalCard proposal={msg.mailProposal} />}

        {effectiveDocExport && (
          <DocExportCard
            msg={msg}
            exp={effectiveDocExport}
            docs={docs}
          />
        )}

        {/* CUTIE MOV EDITABILĂ: SALVEAZĂ ÎN NOTES */}
        {msg.noteProposal && (
          <NoteProposalCard msg={msg} notes={notes} />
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

        <MessageMeta msg={msg} notes={notes} />
      </div>
    </div>
  );
}
