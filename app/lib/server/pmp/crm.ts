// Zonă: server-only — resurse, evenimente și parteneri.

import { NextResponse } from 'next/server';
import { normalizeDepartment } from '../../pmp-types';
import type { PmpHandler } from './types';

export const createResource: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('resources').insert({
    title: String(body.title || '').trim(),
    type: String(body.type || 'Document').trim(),
    url_or_ref: String(body.url_or_ref || '').trim() || null,
    department: normalizeDepartment(body.department),
    project_id: body.project_id || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const createEvent: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('events').insert({
    name: String(body.name || '').trim(),
    start_date: body.start_date || null,
    end_date: body.end_date || null,
    location: String(body.location || '').trim() || null,
    status: String(body.status || 'Planificat').trim(),
    department: normalizeDepartment(body.department),
    project_id: body.project_id || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const createPartner: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('partners').insert({
    name: String(body.name || '').trim(),
    contact_person: String(body.contact_person || '').trim() || null,
    contact_info: String(body.contact_info || '').trim() || null,
    status: String(body.status || 'Activ').trim(),
    project_id: body.project_id || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};
