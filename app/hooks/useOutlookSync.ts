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
      await fetch('/api/outlook/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_all_tasks' }),
      });
      await reload();
    } finally {
      setSyncingOutlook(false);
    }
  }

  return { syncingOutlook, openOutlookPopup, handleManualOutlookSync };
}
