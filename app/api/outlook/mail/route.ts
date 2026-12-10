import { NextRequest, NextResponse } from 'next/server';
import { isValidEmail } from '../../../lib/meeting-proposal';
import { sendOutlookMail } from '../../../lib/server/outlook-mail';

/** Trimite un mail confirmat în card. */
export async function POST(req: NextRequest) {
  try {
    // Cerere JSON obligatorie: alt site deschis în browser nu poate trimite mailuri în numele tău
    if (!req.headers.get('content-type')?.startsWith('application/json')) {
      return NextResponse.json({ error: 'Cerere invalidă.' }, { status: 415 });
    }
    const body = await req.json();
    const to: string[] = Array.isArray(body.to) ? body.to.map(String) : [];
    const cc: string[] = Array.isArray(body.cc) ? body.cc.map(String) : [];
    const subject = String(body.subject || '').trim();
    const text = String(body.body || '').trim();
    const messageId = String(body.replyTo?.messageId || '');

    if (to.length === 0 || ![...to, ...cc].every(isValidEmail)) {
      return NextResponse.json({ error: 'Destinatari lipsă sau invalizi.' }, { status: 400 });
    }
    if (!text || (!messageId && !subject)) {
      return NextResponse.json({ error: 'Lipsește subiectul sau textul.' }, { status: 400 });
    }

    await sendOutlookMail({
      to,
      cc,
      subject,
      body: text,
      replyTo: messageId ? { ref: '', messageId, from: '', subject } : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Eroare la trimiterea mailului.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
