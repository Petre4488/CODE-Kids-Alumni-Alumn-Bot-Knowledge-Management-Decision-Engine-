// Zonă: server-only — importul în CRM din Google Sheets și Excel.

import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { normalizeDepartment } from '../../pmp-types';
import { mapPeopleRows, normKey, pickCol } from './people-mapping';
import { unknownAction } from './responses';
import type { Db, PmpHandler } from './types';

async function upsertPeopleRecords(
  supabase: Db,
  formatted: ReturnType<typeof mapPeopleRows>
): Promise<{ inserted: number; updated: number }> {
  const { data: existingData, error: readErr } = await supabase
    .from('people')
    .select('id, full_name, email, role');
  // fără lista existentă, toate rândurile ar fi inserate ca duplicate
  if (readErr) throw new Error(readErr.message);

  const existing = existingData || [];
  const byEmail = new Map<string, { id: string; role: string }>();
  const byName = new Map<string, { id: string; role: string }>();

  for (const p of existing) {
    if (p.email) byEmail.set(p.email.toLowerCase().trim(), { id: p.id, role: p.role });
    byName.set(normKey(p.full_name), { id: p.id, role: p.role });
  }

  const toInsert: typeof formatted = [];
  let updated = 0;
  const updateErrors: string[] = [];

  for (const row of formatted) {
    const match =
      (row.email ? byEmail.get(row.email.toLowerCase().trim()) : undefined) ||
      byName.get(normKey(row.full_name));

    if (match) {
      const preservedRole =
        match.role && match.role !== 'Membru Activ' ? match.role : row.role;

      const { error } = await supabase
        .from('people')
        .update({
          full_name: row.full_name,
          role: preservedRole,
          department: row.department,
          age: row.age,
          email: row.email,
          phone: row.phone,
          location: row.location,
          notes: row.notes,
        })
        .eq('id', match.id);
      if (error) updateErrors.push(error.message);
      else updated++;
    } else {
      toInsert.push(row);
    }
  }

  if (toInsert.length > 0) {
    const { error } = await supabase.from('people').insert(toInsert);
    if (error) throw new Error(error.message);
  }

  if (updateErrors.length > 0) {
    throw new Error(
      `Import incomplet: ${updateErrors.length} persoane nu au putut fi actualizate ` +
        `(${updated} actualizate, ${toInsert.length} adăugate). Prima eroare: ${updateErrors[0]}`
    );
  }

  return { inserted: toInsert.length, updated };
}

export const importGoogleSheet: PmpHandler = async (body, supabase) => {
  const sheetUrl: string = String(body.sheetUrl || '').trim();
  const idMatch = sheetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch) {
    return NextResponse.json(
      { error: 'Link Google Sheets invalid. Copiază URL-ul complet din browser.' },
      { status: 400 }
    );
  }

  const gidMatch = sheetUrl.match(/[#&?]gid=([0-9]+)/);
  const exportUrl = `https://docs.google.com/spreadsheets/d/${idMatch[1]}/export?format=csv${
    gidMatch ? `&gid=${gidMatch[1]}` : ''
  }`;

  const csvRes = await fetch(exportUrl);
  if (!csvRes.ok) {
    return NextResponse.json(
      {
        error:
          'Nu pot accesa Google Sheet-ul. Setează Share -> Anyone with the link (Viewer) sau descarcă-l ca .xlsx.',
      },
      { status: 400 }
    );
  }

  const csvText = await csvRes.text();
  if (csvText.trim().startsWith('<!DOCTYPE html')) {
    return NextResponse.json(
      {
        error:
          'Sheet-ul este privat. Dă Share -> Anyone with the link (Viewer) sau încarcă fișierul .xlsx/.csv.',
      },
      { status: 400 }
    );
  }

  const wb = XLSX.read(csvText, { type: 'string' });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wb.Sheets[wb.SheetNames[0]],
    { defval: '' }
  );

  const formatted = mapPeopleRows(rows);
  if (formatted.length === 0) {
    return NextResponse.json(
      { error: 'Nu am găsit coloana „Nume și prenume” în Google Sheet.' },
      { status: 400 }
    );
  }

  const { inserted, updated } = await upsertPeopleRecords(supabase, formatted);
  return NextResponse.json({
    ok: true,
    importedCount: inserted + updated,
    inserted,
    updated,
  });
};

export const importExcel: PmpHandler = async (body, supabase) => {
  const targetTable: string = body.targetTable || 'people';
  const rows: Record<string, unknown>[] = Array.isArray(body.rows) ? body.rows : [];

  if (rows.length === 0) {
    return NextResponse.json(
      { error: 'Fișierul Excel nu conține rânduri valide.' },
      { status: 400 }
    );
  }

  if (targetTable === 'people') {
    const formatted = mapPeopleRows(rows);
    if (formatted.length === 0) {
      return NextResponse.json(
        { error: 'Nu am găsit coloana „Nume și prenume” / „Nume” în fișier.' },
        { status: 400 }
      );
    }
    const { inserted, updated } = await upsertPeopleRecords(supabase, formatted);
    return NextResponse.json({
      ok: true,
      importedCount: inserted + updated,
      inserted,
      updated,
    });
  }

  if (targetTable === 'resources') {
    const formatted = rows
      .map((r) => {
        const title = pickCol(r, ['titlu', 'title', 'nume']);
        if (!title) return null;
        return {
          title,
          type: pickCol(r, ['tip', 'type']) || 'Document',
          url_or_ref: pickCol(r, ['link', 'url', 'referinta']) || null,
          department: normalizeDepartment(pickCol(r, ['departament', 'department'])),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (formatted.length === 0) {
      return NextResponse.json({ error: 'Nu am găsit rânduri valide.' }, { status: 400 });
    }
    const { error } = await supabase.from('resources').insert(formatted);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, importedCount: formatted.length });
  }

  if (targetTable === 'events') {
    const formatted = rows
      .map((r) => {
        const name = pickCol(r, ['nume eveniment', 'nume', 'name']);
        if (!name) return null;
        return {
          name,
          start_date: pickCol(r, ['data', 'start_date']) || null,
          location: pickCol(r, ['locatie', 'location']) || null,
          status: pickCol(r, ['status']) || 'Planificat',
          department: normalizeDepartment(pickCol(r, ['departament', 'department'])),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (formatted.length === 0) {
      return NextResponse.json({ error: 'Nu am găsit rânduri valide.' }, { status: 400 });
    }
    const { error } = await supabase.from('events').insert(formatted);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, importedCount: formatted.length });
  }

  if (targetTable === 'partners') {
    const formatted = rows
      .map((r) => {
        const name = pickCol(r, ['nume partener', 'nume', 'name']);
        if (!name) return null;
        return {
          name,
          contact_person: pickCol(r, ['persoana contact', 'contact_person']) || null,
          contact_info: pickCol(r, ['email', 'telefon', 'contact_info']) || null,
          status: pickCol(r, ['status']) || 'Activ',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (formatted.length === 0) {
      return NextResponse.json({ error: 'Nu am găsit rânduri valide.' }, { status: 400 });
    }
    const { error } = await supabase.from('partners').insert(formatted);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, importedCount: formatted.length });
  }

  return unknownAction();
};
