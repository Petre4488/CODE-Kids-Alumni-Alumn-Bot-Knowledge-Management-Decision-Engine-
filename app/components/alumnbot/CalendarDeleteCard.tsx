'use client';

// Ștergerea unui eveniment din Outlook, propusă de AI și executată doar la click.

import type { AiMeetingProposal } from '../../lib/ai-types';
import type { MeetingProposals } from '../../hooks/useMeetingProposals';
import type { Message } from './types';

interface CalendarDeleteCardProps {
  msg: Message;
  proposal: AiMeetingProposal;
  meetings: MeetingProposals;
}

export function CalendarDeleteCard({ msg, proposal, meetings }: CalendarDeleteCardProps) {
  const { sendingMeetingId, meetingErrors, sendMeeting } = meetings;
  const { original } = proposal;
  if (!original) return null;

  const sending = sendingMeetingId === msg.id;

  return (
    <div className="mt-3 space-y-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs">
      <p className="font-semibold text-rose-300">🗑️ Ștergi acest eveniment?</p>
      <p className="text-zinc-200">{original.title}</p>
      <p className="text-zinc-300">
        {original.start.replace('T', ' ')} → {original.end.replace('T', ' ')}
      </p>
      {original.isRecurring && <p className="text-zinc-400">Se șterge doar această apariție.</p>}
      {original.attendees.length > 0 && (
        <p className="text-amber-300">
          {original.isOrganizer
            ? `Outlook trimite anularea către: ${original.attendees.join(', ')}`
            : 'Evenimentul e organizat de altcineva: dispare doar din calendarul tău.'}
        </p>
      )}
      {meetingErrors[msg.id] && (
        <p className="text-rose-300">⚠️ Nu s-a șters: {meetingErrors[msg.id]}</p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={sending}
          onClick={() => sendMeeting(msg.id, proposal)}
          className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-500 disabled:opacity-50"
        >
          {sending ? 'Șterg...' : 'Da, șterge din Outlook'}
        </button>
      </div>
    </div>
  );
}
