'use client';

import { useState } from 'react';
import type { PostItNote } from '../../lib/pmp-types';
import type { BusyProps } from './constants';

interface PostItBoardProps extends BusyProps {
  postItNotes: PostItNote[];
  onRefresh: () => Promise<void>;
}

const POSTIT_STYLES: Record<
  PostItNote['color'],
  { card: string; dot: string }
> = {
  amber: {
    card: 'border-amber-400/20 bg-amber-500/[0.07] text-amber-100/90',
    dot: 'bg-amber-400',
  },
  emerald: {
    card: 'border-emerald-400/20 bg-emerald-500/[0.07] text-emerald-100/90',
    dot: 'bg-emerald-400',
  },
  violet: {
    card: 'border-violet-400/20 bg-violet-500/[0.07] text-violet-100/90',
    dot: 'bg-violet-400',
  },
  sky: {
    card: 'border-sky-400/20 bg-sky-500/[0.07] text-sky-100/90',
    dot: 'bg-sky-400',
  },
};

export function PostItBoard({ postItNotes, busyId, setBusyId, onRefresh }: PostItBoardProps) {
  // Post-it state
  const [addingPostIt, setAddingPostIt] = useState(false);
  const [postItText, setPostItText] = useState('');
  const [postItColor, setPostItColor] = useState<PostItNote['color']>('amber');

  async function handleAddPostIt(e: React.FormEvent) {
    e.preventDefault();
    if (!postItText.trim()) return;
    setBusyId('postit');
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_post_it',
          content: postItText.trim(),
          color: postItColor,
        }),
      });
      setPostItText('');
      setAddingPostIt(false);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function convertPostItToTask(pi: PostItNote) {
    setBusyId(pi.id);
    try {
      const today = new Date().toISOString().slice(0, 10);
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: pi.content.slice(0, 120),
          department: 'Board',
          start_date: today,
          deadline: today,
          is_my_task: true,
        }),
      });
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_post_it', id: pi.id }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deletePostIt(id: string) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_post_it', id }),
    });
    await onRefresh();
  }

  return (
    <section className="rounded-2xl border border-white/[0.06] bg-[#15171D] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium text-zinc-100">Post-it Board</h2>
          <span className="text-[11px] text-zinc-500">Sincronizat cu Hub-ul de Notițe</span>
        </div>

        {!addingPostIt ? (
          <button
            type="button"
            onClick={() => setAddingPostIt(true)}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-white/[0.07]"
          >
            + Notă rapidă
          </button>
        ) : (
          <form onSubmit={handleAddPostIt} className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0F1014] px-2 py-1">
              {(Object.keys(POSTIT_STYLES) as PostItNote['color'][]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPostItColor(c)}
                  className={`h-3 w-3 rounded-full transition ${POSTIT_STYLES[c].dot} ${
                    postItColor === c ? 'ring-2 ring-white/80' : 'opacity-40'
                  }`}
                />
              ))}
            </div>
            <input
              type="text"
              autoFocus
              value={postItText}
              onChange={(e) => setPostItText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setAddingPostIt(false);
              }}
              placeholder="Notează o idee din zbor..."
              className="w-60 rounded-lg border border-white/[0.08] bg-[#0F1014] px-3 py-1 text-zinc-100 placeholder-zinc-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!postItText.trim() || busyId === 'postit'}
              className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900 hover:bg-white disabled:opacity-40"
            >
              Lipește
            </button>
          </form>
        )}
      </div>

      {postItNotes.length === 0 ? (
        <p className="py-3 text-xs text-zinc-500">
          Nicio notiță rapidă lipită momentan.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {postItNotes.map((pi) => {
            const st = POSTIT_STYLES[pi.color] || POSTIT_STYLES.amber;
            return (
              <div
                key={pi.id}
                className={`group flex flex-col justify-between rounded-xl border p-3.5 text-xs ${st.card}`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{pi.content}</p>
                <div className="mt-3 flex items-center justify-between pt-2 text-[11px] opacity-70 transition group-hover:opacity-100">
                  <button
                    type="button"
                    disabled={busyId === pi.id}
                    onClick={() => convertPostItToTask(pi)}
                    className="rounded bg-black/25 px-2 py-0.5 font-medium hover:bg-black/40"
                  >
                    → Fă Task
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePostIt(pi.id)}
                    className="px-1 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
