import type { PromptTemplate } from './types';

export const STARTER_QUESTIONS = [
  'Fă-mi un status update live pe toate departamentele și proiectele active.',
  'Cine din baza de date CRM are skill-uri tehnice sau de organizare și e disponibil?',
  'Care sunt pașii și condițiile pentru alegerea sau demiterea board-ului?',
  'Adaugă task-ul de a crea agenda pentru ședința de Board și propune pașii necesari.',
];

export const BUILTIN_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'tpl-pmp-plan',
    label: '✦ Plan Proiect + Task-uri',
    category: 'Execuție',
    suggestedMode: 'analytic',
    body: `Obiectiv: [ce vrem să lansăm / organizăm]
Deadline țintă: [data]
Departamente implicate: [ex: Comunicare, Tehnic, Board]
Constrângeri / Resurse: [buget, oameni disponibili, dependențe]

Propune structura proiectului (nou sau existent) și lista completă de task-uri cu responsabili din CRM și termene intermediare, în format de aprobat (pmp_plan).`,
  },
  {
    id: 'tpl-audit-docs',
    label: '🔍 Audit & Contradicții Documente',
    category: 'Analiză',
    suggestedMode: 'deep',
    body: `Compară procedurile interne despre: [subiectul / regula]
Verifică exclusiv în documentele interne și în Notes:
1. Ce reguli, praguri sau responsabilități sunt definite exact.
2. Dacă există contradicții între documente (ex: Ghid 2026 vs. 2027).
3. Ce lipsește sau e ambiguu și trebuie decis în Board.`,
  },
  {
    id: 'tpl-diagram',
    label: '🗺️ Diagramă Excalidraw',
    category: 'Vizual',
    suggestedMode: 'analytic',
    body: `Construiește o diagramă Mermaid curată pentru: [fluxul / organigrama / procesul]
Cerințe:
- Folosește strict denumirile exacte din documente și CRM.
- Grupează nodurile clar pe etape/departamente (maxim 12-15 noduri).
- Adaugă sub diagramă 3 observații cheie despre blocajele posibile.`,
  },
  {
    id: 'tpl-word-doc',
    label: '📄 Document Word Fundația Progress',
    category: 'Documente',
    suggestedMode: 'analytic',
    body: `Generează un document Word (.docx) pe template-ul Fundația Progress despre: [subiect / raport / minută]
Include secțiuni clare, cifre exacte din CRM/documente și pași următori (bloc doc_export).`,
  },
];

export const OUTPUT_MODIFIERS = [
  {
    label: '✦ Plan PMP (Task-uri)',
    snippet: '\n\nGenerează la final un bloc pmp_plan cu proiectul și task-urile concrete pentru aprobare 1-click.',
  },
  {
    label: '📄 Export Word (.docx)',
    snippet: '\n\nGenerează la final un bloc doc_export (fileType: "docx") gata de descărcat pe template-ul Fundația Progress.',
  },
  {
    label: '📊 Export Excel (.xlsx)',
    snippet: '\n\nGenerează la final un bloc doc_export (fileType: "xlsx") cu tabelul structurat pe coloane.',
  },
  {
    label: '🗺️ Diagramă Mermaid',
    snippet: '\n\nInclude o diagramă ```mermaid curată care să vizualizeze structura/fluxul.',
  },
  {
    label: "🔍 Devil's Advocate",
    snippet: '\n\nAtacă ideea critic: arată 3 riscuri reale, unde poate eșua și cum le prevenim.',
  },
  {
    label: '✂️ Ultra-concis',
    snippet: '\n\nRăspunde scurt, strict pe bullet points acționabile, fără introduceri.',
  },
];

export const CUSTOM_TEMPLATES_KEY = 'alumn_bot_custom_templates_v1';
