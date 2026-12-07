// Zonă: client-only — apelul către `POST /api/pmp`, cu numele acțiunilor tipate.

import type { PmpAction } from './pmp-types';

export function postPmp(action: PmpAction, payload: Record<string, unknown> = {}) {
  return fetch('/api/pmp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  });
}
