'use client';

// Bara laterală cu conversațiile salvate.

import type { ChatCore } from '../../hooks/useChatCore';
import type { ChatSessions } from '../../hooks/useChatSessions';

interface SessionSidebarProps {
  core: ChatCore;
  sessions: ChatSessions;
}

export function SessionSidebar({ core, sessions }: SessionSidebarProps) {
  const {
    sessionsList,
    activeSessionId,
    startNewChat,
  } = core;
  const {
    editingSessionId,
    setEditingSessionId,
    editingTitle,
    setEditingTitle,
    openSavedSession,
    deleteSavedSession,
    startRenamingSession,
    saveRenamedSession,
  } = sessions;

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/70">
      <div className="border-b border-zinc-800 p-2.5">
        <button
          type="button"
          onClick={startNewChat}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
        >
          + Chat nou
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Conversații ({sessionsList.length})
        </p>

        {sessionsList.map((s) => {
          const isActive = activeSessionId === s.id;
          const isEditing = editingSessionId === s.id;

          return (
            <div
              key={s.id}
              onClick={() => !isEditing && openSavedSession(s.id)}
              className={`group flex cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                isActive
                  ? 'border border-zinc-700 bg-zinc-800 text-zinc-100'
                  : 'border border-transparent text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
              }`}
            >
              <div className="min-w-0 flex-1">
                {isEditing ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRenamedSession(s.id);
                        if (e.key === 'Escape') setEditingSessionId(null);
                      }}
                      className="w-full rounded border border-emerald-500/60 bg-zinc-950 px-1.5 py-0.5 text-xs text-zinc-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => saveRenamedSession(s.id)}
                      className="rounded px-1 text-emerald-400 hover:bg-zinc-700"
                    >
                      ✓
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span>{s.session_type === 'decision' ? '🧠' : '💬'}</span>
                      <span className="truncate font-medium">{s.title}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                      <span>
                        {new Date(s.updated_at).toLocaleDateString('ro-RO', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                      <span>· {s.total_tokens.toLocaleString()} tok</span>
                    </div>
                  </>
                )}
              </div>

              {!isEditing && (
                <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={(e) => startRenamingSession(e, s)}
                    title="Redenumește"
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-700 hover:text-emerald-300"
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    onClick={(e) => deleteSavedSession(e, s.id)}
                    title="Șterge"
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-700 hover:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
