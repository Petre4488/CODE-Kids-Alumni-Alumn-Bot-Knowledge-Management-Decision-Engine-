'use client';

// Mailul propus de AI: editabil, trimis doar la click.

import { useRef, useState } from 'react';
import type { AiMailProposal } from '../../lib/ai-types';
import { isValidEmail, splitEmails } from '../../lib/meeting-proposal';

const FIELD_CLASS =
  'w-full rounded-lg border border-amber-500/20 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-amber-400 focus:outline-none disabled:opacity-60';

export function MailProposalCard({ proposal }: { proposal: AiMailProposal }) {
  const [to, setTo] = useState(proposal.to.join(', '));
  const [cc, setCc] = useState(proposal.cc.join(', '));
  const [subject, setSubject] = useState(proposal.subject);
  const [body, setBody] = useState(proposal.body);
  const [status, setStatus] = useState<'draft' | 'sending' | 'sent'>('draft');
  const [error, setError] = useState('');
  // Ref, nu state: un dublu-click nu trebuie să trimită mailul de două ori
  const sendingRef = useRef(false);

  const toList = splitEmails(to);
  const ccList = splitEmails(cc);
  const invalid = [...toList, ...ccList].filter((email) => !isValidEmail(email));
  const locked = status !== 'draft';
  const canSend =
    !locked && toList.length > 0 && invalid.length === 0 && Boolean(subject.trim() && body.trim());

  async function send() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setStatus('sending');
    setError('');
    try {
      const res = await fetch('/api/outlook/mail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...proposal, to: toList, cc: ccList, subject, body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la trimiterea mailului.');
      setStatus('sent');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Eroare la trimiterea mailului.');
      setStatus('draft');
      sendingRef.current = false;
    }
  }

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
      <p className="font-semibold text-amber-300">
        {status === 'sent'
          ? '✓ Mail trimis'
          : proposal.replyTo
            ? '✉️ Răspuns propus (încă netrimis)'
            : '✉️ Mail propus (încă netrimis)'}
      </p>
      <label className="block space-y-1 text-zinc-400">
        <span>Către</span>
        <input value={to} disabled={locked} onChange={(e) => setTo(e.target.value)} className={FIELD_CLASS} />
      </label>
      <label className="block space-y-1 text-zinc-400">
        <span>CC</span>
        <input value={cc} disabled={locked} onChange={(e) => setCc(e.target.value)} className={FIELD_CLASS} />
      </label>
      <label className="block space-y-1 text-zinc-400">
        <span>Subiect</span>
        <input
          value={subject}
          disabled={locked || Boolean(proposal.replyTo)}
          onChange={(e) => setSubject(e.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <textarea
        aria-label="Textul mailului"
        rows={8}
        value={body}
        disabled={locked}
        onChange={(e) => setBody(e.target.value)}
        className={FIELD_CLASS}
      />
      {invalid.length > 0 && <p className="text-amber-300">Adrese invalide: {invalid.join(', ')}</p>}
      {error && <p className="text-rose-300">⚠️ Nu s-a trimis: {error}</p>}
      {status !== 'sent' && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!canSend}
            onClick={send}
            className="rounded-lg bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-500 disabled:opacity-50"
          >
            {status === 'sending' ? 'Trimit...' : 'Trimite'}
          </button>
        </div>
      )}
    </div>
  );
}
