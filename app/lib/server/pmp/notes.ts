// Zonă: server-only — notițe de proiect, notițe generale și post-it-uri.

import { NextResponse } from 'next/server';
import type { PmpHandler } from './types';

export const createProjectNote: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('project_notes').insert({
    project_id: body.project_id,
    content: String(body.content || '').trim(),
    is_ai_memory: Boolean(body.is_ai_memory),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase
    .from('projects')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', body.project_id);

  return NextResponse.json({ ok: true });
};

export const updateProjectNote: PmpHandler = async (body, supabase) => {
  const updates: Record<string, unknown> = {
    content: String(body.content || '').trim(),
  };
  if (body.project_id !== undefined) updates.project_id = body.project_id;
  const { error } = await supabase
    .from('project_notes')
    .update(updates)
    .eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const deleteProjectNote: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('project_notes').delete().eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const createGeneralNote: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('general_notes').insert({
    title: String(body.title || 'Notiță').trim(),
    category: String(body.category || 'Ședință').trim(),
    tags: Array.isArray(body.tags) ? body.tags : [],
    content: String(body.content || '').trim(),
    is_ai_memory: Boolean(body.is_ai_memory),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const updateGeneralNote: PmpHandler = async (body, supabase) => {
  const { error } = await supabase
    .from('general_notes')
    .update({
      title: String(body.title || 'Notiță').trim(),
      category: String(body.category || 'Ședință').trim(),
      content: String(body.content || '').trim(),
    })
    .eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const deleteGeneralNote: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('general_notes').delete().eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const toggleNoteAiMemory: PmpHandler = async (body, supabase) => {
  const table = body.noteType === 'project' ? 'project_notes' : 'general_notes';
  const { error } = await supabase
    .from(table)
    .update({ is_ai_memory: Boolean(body.is_ai_memory) })
    .eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const createPostIt: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('post_it_notes').insert({
    content: String(body.content || '').trim(),
    color: body.color || 'amber',
    is_pinned: true,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const updatePostIt: PmpHandler = async (body, supabase) => {
  const updates: Record<string, unknown> = {
    content: String(body.content || '').trim(),
  };
  if (body.color) updates.color = body.color;
  const { error } = await supabase
    .from('post_it_notes')
    .update(updates)
    .eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};

export const deletePostIt: PmpHandler = async (body, supabase) => {
  const { error } = await supabase.from('post_it_notes').delete().eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
};
