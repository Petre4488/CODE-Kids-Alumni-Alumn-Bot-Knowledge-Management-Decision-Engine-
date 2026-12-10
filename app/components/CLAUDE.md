# app/components — UI client

- Toate componentele sunt client components: `'use client'` pe prima linie, **named exports**
  (`export function TasksView(...)`), montate din `app/page.tsx` sau dintr-un view părinte.
- **Date:** doar prin `fetch('/api/...')`. Niciodată Supabase / Azure / Graph direct din componente.
  Din modulele server-only din `lib/` (`outlook-graph`, `live-crm-context`, `lib/server/**`) și din
  `app/api/**` se importă **doar** `import type`.
- **Stare globală** (people, projects, tasks, notes, events, …) vine din `hooks/usePmpData.ts`, apelat în
  `app/page.tsx`, și coboară prin props cu `loadPmpData`. Nu crea copii paralele ale ei.
- Starea care trebuie să supraviețuiască schimbării de tab (filtre CRM, ciorne de notițe) stă în
  hook-uri din `app/hooks/` apelate în pagină, nu în componenta tab-ului (care se demontează).
- Mutările CRM/PM merg prin `POST /api/pmp` cu `{ action: '...', ... }`. În cod nou folosește
  `postPmp(action, payload)` din `lib/pmp-client.ts` (acțiune nouă → adaugă-o în `PmpAction` din `lib/pmp-types.ts`).
- **Organizare:** piesele unui feature stau în subfoldere (`controls/` = picker-e reutilizabile:
  `AlumniSearchPicker`, `CalendarRangePicker`; `task-detail/` = piesele lui `TaskDetailModal`; `dashboard/` = panourile lui `DashboardView`; `tasks/` = piesele lui `TasksView`; `shell/` = sidebar și drawer-ul AI; `crm/`, `notes/` = tab-urile respective; `workspace/` = piesele lui `WorkspaceView`,
  cu `gantt/`, `drawer/` și `export/` (dialogul de export Gantt); calculele de timeline în `workspace/timeline-math.ts`; `alumnbot/` = piesele
  chat-ului (`MessageBubble` + cardurile, `DecisionSessionPanel`, `ChatComposer`, `PromptStudioModal`), cu tipurile în
  `alumnbot/types.ts`). Un fișier per componentă, sub ~400 de linii,
  fără barrel files (`index.ts`). Helperii puri merg în `app/lib/` (ex. `people-utils.ts`).
- **Stil:** Tailwind 4 (clase utilitare; globale în `app/globals.css`). Culori și etichete pentru
  departamente/priorități din `DEPARTMENTS` și `PRIORITY_META` (`lib/pmp-types.ts`), nu hardcodate.
- Texte vizibile în română, cu diacritice.

## Chat-ul (`AlumnBotView`)
`AlumnBotView.tsx` doar compune: starea comună e în `hooks/useChatCore.ts`, iar celelalte hook-uri de chat
(`useChatSessions`, `useChatNotes`, `useActionPlans`, `useDocExports`, `useCustomTemplates`, `useDecisionEngine`,
`useAskChat`) primesc obiectul `core` la fiecare render, ca funcțiile să vadă starea curentă. Componentele din
`alumnbot/` primesc obiectele hook-urilor ca props (`core`, `notes`, `docs`, …). Card nou → fișier nou în `alumnbot/`.

## Componente speciale
- `ExcalidrawDiagram.tsx` — browser-only; se încarcă cu `next/dynamic` (vezi `alumnbot/MessageContent.tsx`) și
  importă `@excalidraw/mermaid-to-excalidraw` dinamic. Păstrează pattern-ul; starea se ține în `localStorage`.
- `StatsChart.tsx` — Recharts; consumă blocurile JSON ```chart emise de AI.
- Blocurile ```mermaid și ```chart au un contract fix cu `lib/system-prompt.ts` — dacă schimbi
  parsarea aici, actualizează și promptul (și invers).
- Exportul Gantt: `workspace/export/GanttExportDialog.tsx` alege interval, departamente, proiecte și task-uri, apoi apelează
  `lib/gantt-export/export.ts` (client-only), care descarcă direct un PDF vectorial (jsPDF + svg2pdf.js, încărcate dinamic,
  font Inter din `public/fonts/`) sau un SVG. Nu adăuga fișiere numite `layout.ts` sub `app/` (Next le tratează ca layout de rută).
