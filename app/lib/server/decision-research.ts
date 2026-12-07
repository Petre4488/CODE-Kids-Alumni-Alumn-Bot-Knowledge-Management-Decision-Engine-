// Zonă: server-only — asamblează research-ul (documente, Notes, web) pentru o sesiune de decizie.

import type { ResearchCache } from '../decision-types';
import { toUniqueSources, type MatchedChunk, type MatchedNote } from './rag';
import type { WebResult } from './web-search';

export function buildResearchCache(
  matched: MatchedChunk[],
  matchedNotes: MatchedNote[],
  webResults: WebResult[]
): ResearchCache {
  return {
    foundInKb: matched.length > 0 || matchedNotes.length > 0,
    docContext: matched.length
      ? matched
          .map(
            (c) =>
              `--- DOCUMENT INTERN: ${c.document_title} (relevanță: ${(c.similarity * 100).toFixed(0)}%) ---\n${c.content}`
          )
          .join('\n\n')
      : 'Nu s-au găsit proceduri sau date despre acest subiect în documentele interne.',
    notesContext: matchedNotes.length
      ? matchedNotes
          .map(
            (n) =>
              `--- NOTIȚĂ CONFIRMATĂ PETRE (${new Date(n.created_at).toLocaleDateString('ro-RO')}) ---\n${n.content}`
          )
          .join('\n\n')
      : '',
    webContext: webResults.length
      ? webResults
          .map((w) => `--- SURSA WEB: ${w.title} (${w.url}) ---\n${w.content}`)
          .join('\n\n')
      : '',
    sources: toUniqueSources(matched),
    notesUsed: matchedNotes.map((n) => ({
      content: n.content,
      date: new Date(n.created_at).toLocaleDateString('ro-RO'),
    })),
    webSources: webResults.map((w) => ({ title: w.title, url: w.url })),
  };
}
