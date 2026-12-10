'use client';

// Evenimentul de calendar propus de AI: editabil, creat în Outlook doar la click.

import { useState } from 'react';
import type { AiMeetingProposal } from '../../lib/ai-types';
import { isLocalDateTime, isValidEmail, splitEmails } from '../../lib/meeting-proposal';
import type { MeetingProposals } from '../../hooks/useMeetingProposals';
import { CalendarDeleteCard } from './CalendarDeleteCard';
import { MeetingResultCard } from './MeetingResultCard';
import type { Message } from './types';

interface MeetingProposalCardProps {
  msg: Message;
  proposal: AiMeetingProposal;
  meetings: MeetingProposals;
}

const FIELD_CLASS =
  'w-full rounded-lg border border-sky-500/20 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-sky-400 focus:outline-none';

export function MeetingProposalCard({ msg, proposal, meetings }: MeetingProposalCardProps) {
  const { sendingMeetingId, meetingErrors, sendMeeting } = meetings;
  const [draft, setDraft] = useState(proposal);
  const [attendeesText, setAttendeesText] = useState(proposal.attendees.join(', '));

  if (msg.meetingResult) return <MeetingResultCard result={msg.meetingResult} />;
  if (proposal.action === 'delete') {
    return <CalendarDeleteCard msg={msg} proposal={proposal} meetings={meetings} />;
  }

  const { original } = proposal;
  const isUpdate = proposal.action === 'update';
  const attendees = splitEmails(attendeesText);
  const invalidEmails = attendees.filter((email) => !isValidEmail(email));
  const validInterval =
    isLocalDateTime(draft.start) && isLocalDateTime(draft.end) && draft.end > draft.start;
  const sending = sendingMeetingId === msg.id;
  const canSend =
    Boolean(draft.title.trim()) && validInterval && invalidEmails.length === 0 && !sending;

  const patch = (changes: Partial<AiMeetingProposal>) =>
    setDraft((prev) => ({ ...prev, ...changes }));

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs">
      <p className="font-semibold text-sky-300">
        {isUpdate
          ? '✏️ Modificare propusă (încă neaplicată)'
          : '📅 Propunere eveniment (încă nu e în calendar)'}
      </p>
      {original && (
        <p className="text-zinc-400">
          Acum: {original.title}, {original.start.replace('T', ' ')} →{' '}
          {original.end.replace('T', ' ')}
          {original.isRecurring && ' (se modifică doar această apariție)'}
        </p>
      )}

      <input
        aria-label="Titlu eveniment"
        value={draft.title}
        onChange={(e) => patch({ title: e.target.value })}
        className={FIELD_CLASS}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-zinc-400">
          <span>Început</span>
          <input
            type="datetime-local"
            value={draft.start}
            onChange={(e) => patch({ start: e.target.value })}
            className={FIELD_CLASS}
          />
        </label>
        <label className="space-y-1 text-zinc-400">
          <span>Sfârșit</span>
          <input
            type="datetime-local"
            value={draft.end}
            onChange={(e) => patch({ end: e.target.value })}
            className={FIELD_CLASS}
          />
        </label>
      </div>
      <label className="block space-y-1 text-zinc-400">
        <span>Invitați (email-uri separate prin virgulă)</span>
        <input
          value={attendeesText}
          onChange={(e) => setAttendeesText(e.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <label className="block space-y-1 text-zinc-400">
        <span>{isUpdate ? 'Descriere nouă (gol = neschimbată)' : 'Descriere'}</span>
        <textarea
          rows={3}
          value={draft.description}
          onChange={(e) => patch({ description: e.target.value })}
          className={FIELD_CLASS}
        />
      </label>
      {!isUpdate && (
        <label className="flex items-center gap-2 text-zinc-300">
          <input
            type="checkbox"
            checked={draft.isOnlineMeeting}
            onChange={(e) => patch({ isOnlineMeeting: e.target.checked })}
          />
          <span>Cu link Teams</span>
        </label>
      )}
      {isUpdate && attendees.length > 0 && (
        <p className="text-zinc-400">Outlook va anunța invitații despre modificare.</p>
      )}

      {!validInterval && (
        <p className="text-amber-300">Sfârșitul trebuie să fie după început.</p>
      )}
      {invalidEmails.length > 0 && (
        <p className="text-amber-300">Adrese invalide: {invalidEmails.join(', ')}</p>
      )}
      {meetingErrors[msg.id] && (
        <p className="text-rose-300">⚠️ Nu s-a salvat: {meetingErrors[msg.id]}</p>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!canSend}
          onClick={() => sendMeeting(msg.id, { ...draft, title: draft.title.trim(), attendees })}
          className="rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white hover:bg-sky-500 disabled:opacity-50"
        >
          {sending
            ? 'Trimit...'
            : isUpdate
              ? 'Salvează în Outlook'
              : attendees.length > 0
                ? `Trimite în Outlook + ${attendees.length} invitații`
              : 'Trimite în Outlook'}
        </button>
      </div>
    </div>
  );
}
