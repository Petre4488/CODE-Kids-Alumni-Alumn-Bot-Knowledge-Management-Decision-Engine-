// Zonă: server-only — răspunsuri comune ale acțiunilor PMP.

import { NextResponse } from 'next/server';

export function unknownAction() {
  return NextResponse.json({ error: 'Acțiune necunoscută.' }, { status: 400 });
}
