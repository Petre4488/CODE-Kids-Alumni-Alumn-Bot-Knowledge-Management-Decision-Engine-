// Zonă: server-only — blocul de context trimis modelului (documente, Notes, CRM, ID-uri, șabloane, web).

import type { MatchedChunk, MatchedNote } from './rag';
import type { WebResult } from './web-search';

export interface ProjectRef {
  id: string;
  title: string;
  department: string;
  is_core_team: boolean;
}

export interface PersonRef {
  id: string;
  full_name: string;
  role: string;
  department: string;
}

export interface TemplateRef {
  id: string;
  name: string;
  file_type: string;
  category: string;
}

export function buildAskContext({
  matched,
  matchedNotes,
  webResults,
  liveCrmContext,
  projectsList,
  peopleList,
  templatesList,
  todayIso,
}: {
  matched: MatchedChunk[];
  matchedNotes: MatchedNote[];
  webResults: WebResult[];
  liveCrmContext: string;
  projectsList: ProjectRef[];
  peopleList: PersonRef[];
  templatesList: TemplateRef[];
  todayIso: string;
}): string {
  const docContext = matched.length
      ? matched
          .map(
            (c) =>
              `--- DOCUMENT INTERN: ${c.document_title} (relevanță: ${(c.similarity * 100).toFixed(0)}%) ---\n${c.content}`
          )
          .join('\n\n')
      : 'Niciun fragment relevant în documentele interne.';

  const notesContext = matchedNotes.length
      ? `\n\n=== DECIZII ȘI NOTIȚE CONFIRMATE DE PETRE ===\n` +
        matchedNotes
          .map(
            (n) =>
              `--- NOTIȚĂ PETRE (${new Date(n.created_at).toLocaleDateString('ro-RO')}) ---\n${n.content}`
          )
          .join('\n\n')
      : '';

  const webContext = webResults.length
      ? `\n\n=== REZULTATE DE PE INTERNET ===\n` +
        webResults
          .map((w) => `--- SURSA WEB: ${w.title} (${w.url}) ---\n${w.content}`)
          .join('\n\n')
      : '';

  const idLookupContext = `\n\n=== ID-URI EXACTE PENTRU PROPUNERI TASK/PROIECT (DATA: ${todayIso}) ===\nPROIECTE:\n${
      projectsList.length
        ? projectsList
            .map((p) => `- id="${p.id}" | title="${p.title}" | dept="${p.department}"`)
            .join('\n')
        : '- Niciun proiect.'
    }\nOAMENI:\n${
      peopleList.length
        ? peopleList
            .map(
              (p) =>
                `- id="${p.id}" | name="${p.full_name}" | role="${p.role}" | dept="${p.department}"`
            )
            .join('\n')
        : '- Nicio persoană.'
    }`;

  const templatesContext = templatesList.length
      ? `\n\n=== TEMPLATE-URI DOCUMENTE ÎNCĂRCATE ===\n` +
        templatesList
          .map(
            (t) =>
              `- id="${t.id}" | type="${t.file_type}" | name="${t.name}" | category="${t.category}"`
          )
          .join('\n')
      : '\n\n=== TEMPLATE-URI DOCUMENTE ===\nNiciun template încărcat încă.';

  return `${docContext}${notesContext}${liveCrmContext}${idLookupContext}${templatesContext}${webContext}`;
}
