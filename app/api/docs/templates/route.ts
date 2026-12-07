import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'doc-templates';

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}

export async function GET() {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('doc_templates')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ templates: data || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Eroare la încărcarea template-urilor.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabase();
    const formData = await req.formData();

    const file = formData.get('file') as File | null;
    const name = String(formData.get('name') || '').trim();
    const category = String(formData.get('category') || 'General').trim();
    const replaceId = String(formData.get('replaceId') || '').trim() || null;

    if (!file) {
      return NextResponse.json({ error: 'Selectează un fișier .docx sau .xlsx.' }, { status: 400 });
    }

    const lowerName = file.name.toLowerCase();
    const fileType: 'docx' | 'xlsx' | null = lowerName.endsWith('.docx')
      ? 'docx'
      : lowerName.endsWith('.xlsx')
        ? 'xlsx'
        : null;

    if (!fileType) {
      return NextResponse.json(
        { error: 'Sunt acceptate doar fișiere Word (.docx) sau Excel (.xlsx).' },
        { status: 400 }
      );
    }

    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${fileType}/${Date.now()}-${safeFileName}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, bytes, {
        contentType:
          fileType === 'docx'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        upsert: true,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Eroare upload Storage: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    // Înlocuire template existent (păstrează ID-ul, schimbă fișierul cu varianta nouă)
    if (replaceId) {
      const { data: oldRow } = await supabase
        .from('doc_templates')
        .select('storage_path, name, category')
        .eq('id', replaceId)
        .single();

      const { data: updated, error: updErr } = await supabase
        .from('doc_templates')
        .update({
          name: name || oldRow?.name || file.name.replace(/\.(docx|xlsx)$/i, ''),
          category: category || oldRow?.category || 'General',
          file_type: fileType,
          file_name: file.name,
          storage_path: storagePath,
          updated_at: new Date().toISOString(),
        })
        .eq('id', replaceId)
        .select('*')
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }

      if (oldRow?.storage_path && oldRow.storage_path !== storagePath) {
        await supabase.storage.from(BUCKET).remove([oldRow.storage_path]);
      }

      return NextResponse.json({ ok: true, template: updated });
    }

    // Inserare template nou
    const { data: inserted, error: insErr } = await supabase
      .from('doc_templates')
      .insert({
        name: name || file.name.replace(/\.(docx|xlsx)$/i, ''),
        file_type: fileType,
        category,
        file_name: file.name,
        storage_path: storagePath,
      })
      .select('*')
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, template: inserted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Eroare la salvarea template-ului.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = getSupabase();
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Lipsește ID-ul template-ului.' }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from('doc_templates')
      .select('storage_path')
      .eq('id', id)
      .single();

    const { error } = await supabase.from('doc_templates').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (existing?.storage_path) {
      await supabase.storage.from(BUCKET).remove([existing.storage_path]);
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Eroare la ștergerea template-ului.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}