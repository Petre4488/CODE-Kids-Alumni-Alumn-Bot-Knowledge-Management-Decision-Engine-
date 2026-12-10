@AGENTS.md

# Alumn-Bot · CODE Kids Alumni CRM

Sistem de management al cunoștințelor + CRM/PM pentru Comunitatea de Alumni CODE Kids:
chat RAG pe documente interne, motor iterativ de decizii (SWOT), task-uri/proiecte/Gantt,
note, export DOCX/XLSX și sincronizare Outlook. Detalii funcționale în [README.md](README.md).

## Stack
- **Next.js 16.4** (App Router, `cacheComponents`, `partialPrefetching`, Turbopack) — API-urile diferă
  de ce știi: citește `node_modules/next/dist/docs/` înainte de a scrie cod Next.
- **React 19.3**, **TypeScript strict**, **Tailwind CSS 4** (via `@tailwindcss/turbopack`).
- **Supabase** (Postgres + pgvector, RPC `match_documents` / `match_memory_notes`, Storage `doc-templates`).
- **Azure OpenAI** prin pachetul `openai` (`AzureOpenAI`): `text-embedding-3-small`, `gpt-4o-mini`, `gpt-5-mini`.
- Tavily (căutare web opt-in `/web`), Microsoft Graph (Outlook), Excalidraw, Recharts,
  docxtemplater + pizzip, exceljs, xlsx.

## Comenzi
```bash
npm install --legacy-peer-deps   # obligatoriu --legacy-peer-deps (conflicte peer cu React 19)
npm run dev                      # server dev (regenerează AGENTS.md)
npm run build                    # build producție
npm run lint                     # ESLint (next core-web-vitals + typescript)
npm run typecheck                # tsc --noEmit
npx tsx scripts/ask-test.ts      # test rapid RAG din CLI
npx tsx scripts/ingest-local.ts  # re-indexare clean_docs/ în Supabase (doar la cerere explicită!)
npx tsx scripts/import-pmp-csv.ts <fisier.csv> [--apply] [--replace]  # import proiecte/task-uri (dry-run implicit)
```
Nu există suită de teste. **„Gata”** = `npm run typecheck`, `npm run lint` și `npm run build` trec,
plus verificare manuală în `npm run dev` pentru schimbările de UI.

## Structură
```text
app/
  page.tsx        # SPA-ul principal ('use client'): compune tab-urile și modalele
  hooks/          # starea paginii, a view-ului Proiecte și a chat-ului (date PMP, filtre, sesiuni, decizii)
  layout.tsx      # layout root
  api/            # Route Handlers (server)           → vezi app/api/CLAUDE.md
  components/     # views & modale client             → vezi app/components/CLAUDE.md
  lib/            # tipuri, router modele, prompturi  → vezi app/lib/CLAUDE.md
scripts/          # scripturi CLI tsx (ingest, test)  → vezi scripts/CLAUDE.md
clean_docs/       # documentele Markdown sursă pentru RAG (read-only)
```

## Convenții globale
- **Limbă:** cod, identificatori și nume de fișiere în engleză; texte UI, mesaje de eroare
  și comentarii de domeniu în română (cu diacritice în UI).
- **TypeScript:** strict, fără `any` — folosește `unknown` + narrowing
  (`err instanceof Error ? err.message : '<mesaj RO>'`). Tipează explicit body-urile de request.
- **Importuri:** relative (`../../lib/...`), ca în restul codului; aliasul `@/*` există, dar nu e folosit.
- **Tipuri de domeniu** (Person, Project, TaskItem, DepartmentKey, …) stau în `app/lib/pmp-types.ts`.
  Nu le duplica. Departamentele trec mereu prin `normalizeDepartment()`.
- **Secrete doar pe server:** `SUPABASE_SECRET_KEY`, cheile Azure/Tavily/Microsoft se citesc numai în
  `app/api/**`, `app/lib/` server-only și `scripts/`. Niciodată în fișiere `'use client'` și niciodată
  cu prefix `NEXT_PUBLIC_`. Codul client importă din module server doar cu `import type`.
- **Env:** în `.env.local` (gitignored). Variabile noi → documentează-le în README, secțiunea 7.
- **Nu edita** `next-env.d.ts`, `.next/`, `package-lock.json` manual; `AGENTS.md` e generat de `next dev`.
- **Dimensiune:** fișierele țin sub ~400 de linii; funcționalitate nouă → fișier nou în subfolderul
  feature-ului, nu umflarea view-ului părinte.

## Baza de cunoștințe (`clean_docs/`)
- Documentele sunt **read-only** pentru AI și pentru cod; subfolderul = departamentul.
- `scripts/ingest-local.ts` indexează recursiv **orice** `.md` de acolo → nu pune niciodată
  CLAUDE.md, README sau note de lucru în `clean_docs/`.
- După modificarea documentelor e nevoie de re-ingest (rulat doar de utilizator / la cerere).

## Guardrails AI (nu le slăbi fără cerere explicită)
- Răspunsuri strict ancorate în documente + note confirmate; elementele lipsă → `[Lipsă în documente]`.
- Human-in-the-loop: AI-ul nu salvează în `memory_notes` fără click de confirmare
  (`[NOTE_PROPOSAL: ...]`) și nu emite verdicte despre membri (sancțiuni, strike-uri, demiteri).
- Conflicte între documente → se prezintă ambele variante, decide coordonatorul.
- Web (Tavily) doar opt-in prin `/web`.
- Datele despre minori și datele personale nu ies în loguri sau în răspunsuri inutil.

## FinOps
- Bugetul e Azure for Students: implicit modul `rapid`; auto-escaladarea are plafon `analytic`,
  niciodată automat `deep`. Orice apel LLM nou loghează tokenuri și cost ca rutele existente.
- Evită apeluri LLM/embedding în bucle; cache-uiește rezultatele de research în starea sesiunii.

## Git
- Lucrul curent e pe `main`; nu face commit / push fără cerere explicită.
- Pentru feature-uri noi folosește `/new-feature`.
