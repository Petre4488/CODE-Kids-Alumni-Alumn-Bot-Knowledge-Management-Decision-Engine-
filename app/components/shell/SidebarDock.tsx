'use client';

import type { AppNotification } from '../../lib/pmp-types';

interface SidebarDockProps {
  outlookConnected: boolean;
  syncingOutlook: boolean;
  handleManualOutlookSync: () => void;
  openOutlookPopup: () => void;
  onOpenImport: () => void;
  notifications: AppNotification[];
  notifOpen: boolean;
  setNotifOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export function SidebarDock({
  outlookConnected,
  syncingOutlook,
  handleManualOutlookSync,
  openOutlookPopup,
  onOpenImport,
  notifications,
  notifOpen,
  setNotifOpen,
}: SidebarDockProps) {
  return (
    <>
      {outlookConnected ? (
        <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={syncingOutlook}
          onClick={handleManualOutlookSync}
          className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] text-sky-300 transition hover:bg-white/[0.04]"
        >
          <span>
            {syncingOutlook ? '⏳ Sincronizez...' : '📅 Outlook conectat · Sincronizează'}
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        </button>
        <button
          type="button"
          onClick={openOutlookPopup}
          title="Reconectează Outlook (pentru permisiuni noi)"
          aria-label="Reconectează Outlook"
          className="rounded-xl px-2 py-1.5 text-xs text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
        >
          ↻
        </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={openOutlookPopup}
          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
        >
          <span>📅</span>
          <span>Conectează Outlook</span>
        </button>
      )}

      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={onOpenImport}
          className="flex-1 rounded-xl px-2.5 py-1.5 text-left text-[11px] text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
        >
          📥 Import Sheets
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((p) => !p)}
            className="relative rounded-xl px-2.5 py-1.5 text-xs text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
            title="Alerte operaționale"
          >
            🔔
            {notifications.length > 0 && (
              <span className="ml-1 rounded-full bg-rose-500 px-1.5 font-mono text-[10px] font-bold text-white">
                {notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute bottom-full left-0 z-50 mb-2 w-72 rounded-2xl border border-white/[0.1] bg-[#171920] p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                <span className="text-xs font-medium text-zinc-200">
                  Alerte ({notifications.length})
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs text-zinc-500"
                >
                  ✕
                </button>
              </div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-500">
                    Nicio alertă activă.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-white/[0.03] p-2.5 text-xs"
                    >
                      <p className="font-medium text-zinc-200">{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-zinc-500">{n.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
