'use client';

// Confirmarea unei acțiuni de calendar executate în Outlook.

import type { Message } from './types';

export function MeetingResultCard({ result }: { result: NonNullable<Message['meetingResult']> }) {
  const { sent } = result;
  const heading = {
    create: '✓ Creat în Outlook',
    update: '✓ Modificat în Outlook',
    delete: '✓ Șters din Outlook',
  }[sent.action];

  return (
    <div className="mt-3 space-y-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
      <p className="font-semibold text-emerald-300">
        {heading}: {sent.title}
      </p>
      <p className="text-zinc-300">
        {sent.start.replace('T', ' ')} → {sent.end.replace('T', ' ')}
      </p>
      {sent.action === 'create' && sent.attendees.length > 0 && (
        <p className="text-zinc-400">Invitații trimise către: {sent.attendees.join(', ')}</p>
      )}
      {sent.action === 'create' && sent.isOnlineMeeting && !result.joinUrl && (
        <p className="text-amber-300">
          ⚠️ Outlook nu a generat link Teams. Adaugă-l din Outlook, dacă ai nevoie de el.
        </p>
      )}
      <div className="flex gap-3 text-sky-300">
        {result.webLink && (
          <a href={result.webLink} target="_blank" rel="noopener noreferrer" className="underline">
            Deschide în Outlook
          </a>
        )}
        {result.joinUrl && (
          <a href={result.joinUrl} target="_blank" rel="noopener noreferrer" className="underline">
            Link Teams
          </a>
        )}
      </div>
    </div>
  );
}
