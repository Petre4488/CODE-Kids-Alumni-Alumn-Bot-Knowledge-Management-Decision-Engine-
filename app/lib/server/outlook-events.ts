// Zonă: server-only — modificarea și ștergerea evenimentelor existente din Outlook.

import { getValidOutlookToken, readGraphError } from '../outlook-graph';

const EVENTS_URL = 'https://graph.microsoft.com/v1.0/me/events';

export interface OutlookEventChanges {
  subject?: string;
  start?: string;
  end?: string;
  attendees?: string[];
  description?: string;
}

async function graphRequest(eventId: string, init: RequestInit, query = ''): Promise<Response> {
  const token = await getValidOutlookToken();
  if (!token) throw new Error('Outlook Calendar nu este conectat.');

  const res = await fetch(`${EVENTS_URL}/${encodeURIComponent(eventId)}${query}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(await readGraphError(res));
  return res;
}

const toGraphTime = (value: string) => ({ dateTime: `${value}:00`, timeZone: 'Europe/Bucharest' });

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

/** La meet-urile Teams, corpul conține link-ul de intrare: textul nou se adaugă deasupra lui. */
async function buildBody(eventId: string, description: string) {
  const res = await graphRequest(eventId, { method: 'GET' }, '?$select=isOnlineMeeting,body');
  const event = await res.json();
  if (!event.isOnlineMeeting) return { contentType: 'Text', content: description };

  const html = String(event.body?.content || '');
  const note = `<p>${escapeHtml(description)}</p>`;
  const content = /<body[^>]*>/i.test(html)
    ? html.replace(/<body[^>]*>/i, (tag) => tag + note)
    : note + html;
  return { contentType: 'HTML', content };
}

/** Trimite doar câmpurile schimbate; Outlook anunță singur invitații. */
export async function updateOutlookEvent(eventId: string, changes: OutlookEventChanges) {
  const payload: Record<string, unknown> = {};
  if (changes.subject) payload.subject = changes.subject;
  if (changes.start) payload.start = toGraphTime(changes.start);
  if (changes.end) payload.end = toGraphTime(changes.end);
  if (changes.attendees) {
    payload.attendees = changes.attendees.map((address) => ({
      emailAddress: { address },
      type: 'required',
    }));
  }
  if (changes.description) payload.body = await buildBody(eventId, changes.description);

  const res = await graphRequest(eventId, { method: 'PATCH', body: JSON.stringify(payload) });
  const data = await res.json();
  return {
    webLink: data.webLink as string | undefined,
    joinUrl: data.onlineMeeting?.joinUrl as string | undefined,
  };
}

/** Dacă ești organizatorul și există invitați, Outlook le trimite anularea. */
export async function removeOutlookEvent(eventId: string): Promise<void> {
  await graphRequest(eventId, { method: 'DELETE' });
}
