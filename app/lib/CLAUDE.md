# app/lib — logică partajată

Fiecare modul are o „zonă” clară. Nu le amesteca:

| Zonă | Fișiere | Regulă |
| --- | --- | --- |
| **shared** | `pmp-types.ts`, `model-router.ts`, `people-utils.ts`, `date-utils.ts`, `decision-types.ts`, `ai-types.ts`, `ai-output-parsers.ts`, `summaries.ts`, `task-grouping.ts`, `quick-add.ts`, `ui-types.ts` | Fără Node APIs, fără Supabase/Azure, fără secrete. Importabile din client și server. |
| **server-only** | `live-crm-context.ts`, `outlook-graph.ts`, `system-prompt.ts`, tot din `server/` (`clients`, `rag`, `usage`, `web-search`, `ask-*`, `decision-*`, `docx/`, `pmp/`) | Folosite doar din `app/api/**`. Clientul le importă cel mult cu `import type`. |
| **client-only** | `pmp-client.ts`, `gantt-export/` (intrare: `export.ts`) | Folosește `window` / `document` / `alert`; nu-l importa din rute. |

- Un modul shared nu importă niciodată unul server-only sau client-only.
- Modul nou: decide zona înainte, notează-o într-un comentariu pe primele linii și actualizează tabelul de mai sus.

## pmp-types.ts
Sursa unică pentru tipurile de domeniu (`Person`, `Project`, `TaskItem`, `DepartmentKey`, `PriorityKey`, …)
și constantele `DEPARTMENTS`, `PRIORITY_META`, `HIERARCHICAL_ROLES`. Tipuri noi de domeniu → aici.
Câmpurile oglindesc coloanele din Supabase (snake_case); schimbările de schemă se fac în ambele locuri.

## model-router.ts
- Trei moduri: `rapid` (gpt-4o-mini), `analytic` (gpt-5-mini, reasoning low), `deep` (reasoning high).
- Auto-escaladarea (`shouldAutoEscalateToAnalytic`) are plafon `analytic` — nu o extinde la `deep`.
- Deployment-urile vin din env (`AZURE_CHAT_DEPLOYMENT`, `AZURE_ANALYTIC_DEPLOYMENT`, `AZURE_DEEP_DEPLOYMENT`).

## system-prompt.ts
Orice modificare schimbă comportamentul tuturor rutelor AI. Păstrează contractele parsate în cod:
`[ESCALATE]`, `[NOTE_PROPOSAL: ...]`, `<thinking>...</thinking>`, blocurile ```mermaid și ```chart,
precum și regulile anti-halucinație (Verbatim Label Lock, `[Lipsă în documente]`, conflicte între surse).
Instrucțiunile pentru `pmp_plan` / `note_proposal` / `doc_export` stau în `server/ask-prompt.ts`, iar parsarea în
`ai-output-parsers.ts` (parserele de server și cele de chat) și `components/alumnbot/MessageContent.tsx`. Caută consumatorii cu Grep înainte de a schimba un format.
