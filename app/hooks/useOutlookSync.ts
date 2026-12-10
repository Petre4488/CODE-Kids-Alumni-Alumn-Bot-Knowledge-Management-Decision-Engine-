'use client';

import { useState } from 'react';

/** Conectarea contului Outlook și sincronizarea manuală a task-urilor. */
export function useOutlookSync(reload: () => Promise<void>) {
  const [syncingOutlook, setSyncingOutlook] = useState(false);

  function openOutlookPopup() {
    const w = 520;
    const h = 680;
    const left = window.screenX + (window.outerWidth - w) / 2;
    const top = window.screenY + (window.outerHeight - h) / 2;
    window.open(
      '/api/outlook/auth',
      'OutlookAuth',
      `width=${w},height=${h},left=${left},top=${top}`
    );
  }

  async function handleManualOutlookSync() {
    if (syncingOutlook) return;
    setSyncingOutlook(true);
    try {
      const res = await fetch('/api/outlook/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_all_tasks' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sincronizarea a eșuat.');
      await reload();
      alert(
        data.failed > 0
          ? `Outlook: ${data.synced} task-uri trimise, ${data.failed} eșuate.\n${data.firstError}`
          : `Outlook: ${data.synced} task-uri trimise în calendar.`
      );
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Sincronizarea a eșuat.');
    } finally {
      setSyncingOutlook(false);
    }
  }

  return { syncingOutlook, openOutlookPopup, handleManualOutlookSync };
}
