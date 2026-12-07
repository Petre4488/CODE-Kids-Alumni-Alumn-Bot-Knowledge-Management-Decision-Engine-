// Zonă: server-only — acțiunile pe persoane.

import { NextResponse } from 'next/server';
import { normKey } from './people-mapping';
import type { PmpHandler } from './types';

export const updatePersonRole: PmpHandler = async (body, supabase) => {
  const { error } = await supabase
    .from('people')
    .update({ role: String(body.role || 'Membru Activ') })
    .eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const ensureCorePerson: PmpHandler = async (body, supabase) => {
  const targetName = String(body.full_name || '').trim();
  const targetRole = String(body.role || 'Manager').trim();
  const isPetreTarget = normKey(targetName).includes('petre');
  const isVladTarget = normKey(targetName).includes('vlad');

  const { data: allPeople } = await supabase.from('people').select('*');
  const list = allPeople || [];

  const matched = list.find((p) => {
    const n = normKey(p.full_name);
    if (isPetreTarget) {
      return (
        (n.includes('circeag') && n.includes('petre')) ||
        (n.includes('petre') && (p.role === 'Manager' || p.department === 'Board'))
      );
    }
    if (isVladTarget) {
      return (
        (n.includes('brinzan') && n.includes('vlad')) ||
        (n.includes('vlad') && (p.role === 'Monitorizare' || p.department === 'Board'))
      );
    }
    return n === normKey(targetName);
  });

  if (matched) {
    return NextResponse.json({ ok: true, person: matched });
  }

  const { data: created, error } = await supabase
    .from('people')
    .insert({
      full_name: targetName,
      role: targetRole,
      department: 'Board',
      availability: 'Disponibil',
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, person: created });
};
