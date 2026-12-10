'use client';

// Evenimentele de calendar propuse de AI: se trimit în Outlook doar la click.

import { useRef, useState } from 'react';
import type { AiMeetingProposal } from '../lib/ai-types';
import type { ChatCore } from './useChatCore';

function buildRequest(meeting: AiMeetingProposal) {
  const { action, original } = meeting;
  if (action === 'delete') return { action: 'delete_event', eventId: original?.eventId };

  if (action === 'update' && original) {
    const sameAttendees = meeting.attendees.join() === original.attendees.join();
    const timeChanged = meeting.start !== original.start || meeting.end !== original.end;
    return {
      action: 'update_event',
      eventId: original.eventId,
      subject: meeting.title !== original.title ? meeting.title : undefined,
      start: timeChanged ? meeting.start : undefined,
      end: timeChanged ? meeting.end : undefined,
      attendees: sameAttendees ? undefined : meeting.attendees,
      description: meeting.description || undefined,
    };
  }

  return {
    subject: meeting.title,
    start: meeting.start,
    end: meeting.end,
    attendees: meeting.attendees,
    description: meeting.description || undefined,
    isOnlineMeeting: meeting.isOnlineMeeting,
  };
}

export function useMeetingProposals(core: ChatCore, onDataMutated?: () => Promise<void>) {
  const { setMessages } = core;

  const [sendingMeetingId, setSendingMeetingId] = useState<string | null>(null);
  const [meetingErrors, setMeetingErrors] = useState<Record<string, string>>({});
  // Ref, nu state: un dublu-click nu trebuie să trimită invitațiile de două ori
  const sendingRef = useRef(false);

  async function sendMeeting(msgId: string, meeting: AiMeetingProposal) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSendingMeetingId(msgId);
    setMeetingErrors((prev) => ({ ...prev, [msgId]: '' }));

    try {
      const res = await fetch('/api/outlook/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildRequest(meeting)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la actualizarea calendarului.');

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                meetingResult: {
                  webLink: data.event?.webLink,
                  joinUrl: data.event?.joinUrl,
                  sent: meeting,
                },
              }
            : m
        )
      );
      await onDataMutated?.();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Eroare la actualizarea calendarului.';
      setMeetingErrors((prev) => ({ ...prev, [msgId]: message }));
    } finally {
      sendingRef.current = false;
      setSendingMeetingId(null);
    }
  }

  return { sendingMeetingId, meetingErrors, sendMeeting };
}

export type MeetingProposals = ReturnType<typeof useMeetingProposals>;
