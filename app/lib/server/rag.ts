// Zonă: server-only — embedding + căutarea hibridă în documente și în Notes.

import type { AzureOpenAI } from 'openai';
import type { SourceDoc } from '../decision-types';
import type { getSupabase } from './clients';

export interface MatchedChunk {
  id: string;
  document_title: string;
  department: string | null;
  content: string;
  similarity: number;
}

export interface MatchedNote {
  id: string;
  content: string;
  created_at: string;
  similarity: number;
}

const MIN_DOC_SIMILARITY = 0.35;
const MIN_NOTE_SIMILARITY = 0.38;

export async function embedText(azure: AzureOpenAI, input: string) {
  const res = await azure.embeddings.create({
    model: process.env.AZURE_EMBEDDING_DEPLOYMENT!,
    input,
  });
  return { embedding: res.data[0].embedding, tokens: res.usage?.total_tokens ?? 0 };
}

export async function searchKnowledge(
  supabase: ReturnType<typeof getSupabase>,
  params: {
    embedding: number[];
    queryText: string;
    department: string | null;
    docCount: number;
    noteCount: number;
  }
) {
  const [docsRes, notesRes] = await Promise.all([
    supabase.rpc('match_documents', {
      query_embedding: params.embedding,
      query_text: params.queryText,
      match_count: params.docCount,
      filter_department: params.department,
    }),
    supabase.rpc('match_memory_notes', {
      query_embedding: params.embedding,
      match_count: params.noteCount,
    }),
  ]);

  return {
    docsError: docsRes.error,
    matched: ((docsRes.data as MatchedChunk[]) || []).filter(
      (c) => c.similarity >= MIN_DOC_SIMILARITY
    ),
    matchedNotes: ((notesRes.data as MatchedNote[]) || []).filter(
      (n) => n.similarity >= MIN_NOTE_SIMILARITY
    ),
  };
}

/** Un rând per document, cu cea mai mare relevanță dintre fragmentele lui. */
export function toUniqueSources(matched: MatchedChunk[]): SourceDoc[] {
  return Array.from(
    matched
      .reduce((map, item) => {
        const existing = map.get(item.document_title);
        if (!existing || item.similarity > existing.similarity) {
          map.set(item.document_title, {
            title: item.document_title,
            department: item.department,
            similarity: item.similarity,
          });
        }
        return map;
      }, new Map<string, SourceDoc>())
      .values()
  );
}
