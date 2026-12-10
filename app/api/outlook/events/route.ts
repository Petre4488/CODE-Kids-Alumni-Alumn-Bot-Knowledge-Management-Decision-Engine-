import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  createOutlookMeeting,
  fetchOutlookEvents,
  getValidOutlookToken,
  syncTaskToOutlook,
} from '../../../lib/outlook-graph';
import { isLocalDateTime, isValidEmail } from '../../../lib/meeting-proposal';
import { removeOutlookEvent, updateOutlookEvent } from '../../../lib/server/outlook-events';
import { TaskItem } from '../../../lib/pmp-types';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

export async function GET(req: NextRequest) {
  try {
    const token = await getValidOutlookToken();
    if (!token) {
      return NextResponse.json({ connected: false, events: [] });
    }

    const now = new Date();
    const defaultStart = new Date(now.getTime() - 15 * 86400000).toISOString().slice(0, 10);
    const defaultEnd = new Date(now.getTime() + 45 * 86400000).toISOString().slice(0, 10);

    const start = req.nextUrl.searchParams.get('start') || defaultStart;
    const end = req.nextUrl.searchParams.get('end') || defaultEnd;

    const events = await fetchOutlookEvents(start, end);
    return NextResponse.json({ connected: true, events });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Eroare citire Outlook.';
    return NextResponse.json({ connected: false, events: [], error: msg });
  }
}

export async function POST(req: NextRequest) {
  try {
    // Cerere JSON obligatorie: alt site deschis în browser nu poate trimite invitații în numele tău
    if (!req.headers.get('content-type')?.startsWith('application/json')) {
      return NextResponse.json({ error: 'Cerere invalidă.' }, { status: 415 });
    }
    const body = await req.json();

    if (body.action === 'sync_all_tasks') {
      const { data: tasks } = await supabase
        .from('tasks')
        .select('*')
        .neq('status', 'done');

      const list = (tasks as TaskItem[]) || [];
      let synced = 0;
      let failed = 0;
      let firstError: string | null = null;
      for (const t of list) {
        if (!t.deadline && !t.start_date) continue;
        const result = await syncTaskToOutlook(t);
        if (result.ok) {
          synced++;
        } else {
          failed++;
          firstError ??= result.error;
        }
      }
      return NextResponse.json({ ok: failed === 0, synced, failed, firstError });
    }

    if (body.action === 'delete_event' || body.action === 'update_event') {
      const eventId = String(body.eventId || '');
      if (!eventId) {
        return NextResponse.json({ error: 'Lipsește evenimentul.' }, { status: 400 });
      }
      if (body.action === 'delete_event') {
        await removeOutlookEvent(eventId);
        return NextResponse.json({ ok: true });
      }

      const newStart = body.start ? String(body.start) : undefined;
      const newEnd = body.end ? String(body.end) : undefined;
      const newAttendees = Array.isArray(body.attendees) ? body.attendees.map(String) : undefined;
      if (
        (newStart || newEnd) &&
        !(newStart && newEnd && isLocalDateTime(newStart) && isLocalDateTime(newEnd) && newEnd > newStart)
      ) {
        return NextResponse.json({ error: 'Interval invalid pentru eveniment.' }, { status: 400 });
      }
      if (newAttendees && !newAttendees.every(isValidEmail)) {
        return NextResponse.json({ error: 'Există adrese de email invalide.' }, { status: 400 });
      }

      const updated = await updateOutlookEvent(eventId, {
        subject: body.subject ? String(body.subject) : undefined,
        start: newStart,
        end: newEnd,
        attendees: newAttendees,
        description: body.description ? String(body.description) : undefined,
      });
      return NextResponse.json({ ok: true, event: updated });
    }

    const start = String(body.start || '');
    const end = String(body.end || '');
    const attendees: string[] = Array.isArray(body.attendees) ? body.attendees.map(String) : [];
    if (!isLocalDateTime(start) || !isLocalDateTime(end) || end <= start) {
      return NextResponse.json({ error: 'Interval invalid pentru eveniment.' }, { status: 400 });
    }
    if (!attendees.every(isValidEmail)) {
      return NextResponse.json({ error: 'Există adrese de email invalide.' }, { status: 400 });
    }

    const created = await createOutlookMeeting({
      subject: String(body.subject || 'Meet Alumni CODE Kids'),
      startDateTime: start,
      endDateTime: end,
      attendees,
      description: body.description ? String(body.description) : undefined,
      isOnlineMeeting: body.isOnlineMeeting !== false,
    });

    return NextResponse.json({ ok: true, event: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Eroare la programarea meet-ului.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE() {
  await supabase.from('outlook_integration').delete().eq('id', 'default');
  return NextResponse.json({ ok: true });
}