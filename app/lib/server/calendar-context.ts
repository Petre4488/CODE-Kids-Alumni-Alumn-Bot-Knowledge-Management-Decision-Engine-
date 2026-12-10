// Zonă: server-only — calendarul Outlook ca text pentru model: evenimente (cu referințe) + intervale libere.

import type { CalendarEventRef } from '../ai-types';
import { addDays, DAY_END, DAY_START, freeSlotsForDay } from '../free-slots';
import { fetchOutlookEvents, getValidOutlookToken } from '../outlook-graph';

const PAST_DAYS = 7;
const FUTURE_DAYS = 60;

export interface CalendarSnapshot {
  block: string;
  events: CalendarEventRef[];
}

export const SKIPPED_CALENDAR: CalendarSnapshot = {
  block:
    '\n\n--- OUTLOOK CALENDAR ---\nNeîncărcat la acest mesaj. Dacă e nevoie de el, cere-i lui Petre să întrebe menționând „calendar”; nu presupune ce are sau când e liber.',
  events: [],
};

const unavailable = (reason: string): CalendarSnapshot => ({
  block: `\n\n--- OUTLOOK CALENDAR ---\n${reason} NU știi ce evenimente există sau când e liber Petre; spune asta.`,
  events: [],
});

const weekday = (day: string) =>
  new Intl.DateTimeFormat('ro-RO', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T12:00:00Z`)
  );

export async function loadCalendarSnapshot(): Promise<CalendarSnapshot> {
  try {
    if (!(await getValidOutlookToken())) return unavailable('Outlook nu este conectat.');

    // „sv-SE” dă formatul YYYY-MM-DD HH:mm
    const now = new Date()
      .toLocaleString('sv-SE', { timeZone: 'Europe/Bucharest' })
      .slice(0, 16)
      .replace(' ', 'T');
    const today = now.slice(0, 10);
    const from = addDays(today, -PAST_DAYS);
    const to = addDays(today, FUTURE_DAYS);

    const all = await fetchOutlookEvents(from, to);
    const own = all.filter((e) => !e.isAppSyncedTask && !e.isCancelled);

    const events: CalendarEventRef[] = own.map((e, index) => ({
      ref: `E${index + 1}`,
      eventId: e.id,
      title: e.subject,
      start: e.start,
      end: e.end,
      attendees: e.attendees ?? [],
      isAllDay: e.isAllDay,
      isOrganizer: e.isOrganizer,
      isRecurring: e.isRecurring,
    }));

    const eventLines = events.map(
      (e) =>
        `- [${e.ref}] ${weekday(e.start.slice(0, 10))} ${e.start.replace('T', ' ')} -> ${e.end.replace('T', ' ')} | ${e.title}${
          e.isAllDay ? ' | toată ziua' : ''
        }${e.attendees.length ? ` | invitați: ${e.attendees.join(', ')}` : ''}${
          e.isOrganizer ? '' : ' | organizat de altcineva'
        }`
    );

    const busy = own.filter((e) => e.showAs !== 'free');
    const freeLines: string[] = [];
    for (let day = today; day <= to; day = addDays(day, 1)) {
      const slots = freeSlotsForDay(day, busy, day === today ? now : undefined);
      freeLines.push(`- ${weekday(day)} ${day}: ${slots.join(', ') || 'ocupat'}`);
    }

    return {
      events,
      block: `

--- OUTLOOK CALENDAR LIVE (${from} -> ${to}, ora României) ---
Aceasta e starea reală a calendarului acum; ai încredere în ea, nu în mesajele mai vechi din chat.
${eventLines.join('\n') || 'Niciun eveniment în acest interval.'}

--- INTERVALE LIBERE (între ${DAY_START} și ${DAY_END}) ---
${freeLines.join('\n')}`,
    };
  } catch (err) {
    console.error('loadCalendarSnapshot error:', err instanceof Error ? err.message : err);
    return unavailable('Calendarul Outlook nu a putut fi citit.');
  }
}
