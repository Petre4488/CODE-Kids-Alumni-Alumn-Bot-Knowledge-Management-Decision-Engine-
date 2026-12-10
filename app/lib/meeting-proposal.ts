// Zonă: shared — blocul meeting_proposal din răspunsul modelului și validarea evenimentelor de calendar.

import type { AiMeetingProposal, CalendarEventRef } from './ai-types';

const BLOCK_REGEX = /```\s*meeting_proposal\s*([\s\S]*?)```/i;
const EMAIL_REGEX = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const LOCAL_DATE_TIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value);
}

export function isLocalDateTime(value: string): boolean {
  return LOCAL_DATE_TIME_REGEX.test(value) && !Number.isNaN(Date.parse(`${value}:00Z`));
}

export function splitEmails(text: string): string[] {
  return Array.from(new Set(text.split(/[\s,;]+/).filter(Boolean)));
}

// Calcul în UTC doar ca aritmetică: ora rămâne „de perete”, fără conversie de fus orar
const toMs = (value: string) => Date.parse(`${value}:00Z`);
const addMs = (value: string, ms: number) => new Date(toMs(value) + ms).toISOString().slice(0, 16);

function buildProposal(
  raw: Record<string, unknown>,
  events: CalendarEventRef[]
): AiMeetingProposal | string {
  const action = raw.action === 'update' || raw.action === 'delete' ? raw.action : 'create';
  const original =
    action === 'create' ? undefined : events.find((e) => e.ref === String(raw.eventRef || ''));

  if (action !== 'create' && !original) return 'Nu am identificat evenimentul în calendar.';
  if (action === 'update' && original && !original.isOrganizer) {
    return 'Evenimentul e organizat de altcineva, deci nu îl pot modifica.';
  }
  if (action === 'update' && original?.isAllDay) {
    return 'Evenimentele de o zi întreagă se modifică direct din Outlook.';
  }

  const title = String(raw.title || original?.title || '').trim();
  const start = String(raw.start || original?.start || '').slice(0, 16);
  if (!title || !isLocalDateTime(start)) return 'Lipsesc titlul, ziua sau ora.';

  // La mutare fără „end” păstrăm durata veche; la creare, 1 oră
  const duration = original ? toMs(original.end) - toMs(original.start) : 3600000;
  const rawEnd = String(raw.end || '').slice(0, 16);
  const attendees = Array.isArray(raw.attendees)
    ? splitEmails(raw.attendees.map(String).join(','))
    : (original?.attendees ?? []);

  return {
    action,
    original,
    title,
    start,
    end: isLocalDateTime(rawEnd) && rawEnd > start ? rawEnd : addMs(start, duration),
    attendees,
    description: String(raw.description || '').trim(),
    isOnlineMeeting:
      typeof raw.isOnlineMeeting === 'boolean' ? raw.isOnlineMeeting : attendees.length > 0,
  };
}

export function extractMeetingProposal(
  rawText: string,
  events: CalendarEventRef[]
): { cleanAnswer: string; meetingProposal: AiMeetingProposal | null } {
  const match = rawText.match(BLOCK_REGEX);
  if (!match) return { cleanAnswer: rawText, meetingProposal: null };

  const cleanAnswer = rawText.replace(BLOCK_REGEX, '').trim();
  const failed = (reason: string) => ({
    cleanAnswer:
      `${cleanAnswer}\n\n⚠️ ${reason} Nimic nu s-a schimbat în calendar.`.trim(),
    meetingProposal: null,
  });

  try {
    const parsed: unknown = JSON.parse(match[1].trim());
    if (!parsed || typeof parsed !== 'object') return failed('Nu am putut pregăti propunerea.');
    const proposal = buildProposal(parsed as Record<string, unknown>, events);
    return typeof proposal === 'string'
      ? failed(proposal)
      : { cleanAnswer, meetingProposal: proposal };
  } catch {
    return failed('Nu am putut pregăti propunerea.');
  }
}
