# scripts — utilitare CLI

- Rulează din root: `npx tsx scripts/<fisier>.ts`. Fiecare script încarcă singur env-ul cu
  `dotenv.config({ path: '.env.local' })` și își creează propriii clienți Supabase/Azure.
- `ingest-local.ts` — citește recursiv `clean_docs/**/*.md` (subfolderul = departamentul), face chunking
  și embedding și scrie în `document_chunks` din **Supabase-ul real**. Costă credite Azure și modifică
  baza de cunoștințe → rulează-l doar la cererea explicită a utilizatorului.
- `import-pmp-csv.ts` — importă proiecte + task-uri dintr-un CSV cu o singură foaie (coloana `Tip` =
  Proiect / Task / Milestone). Implicit dry-run; `--apply` scrie (cu backup JSON), `--replace` șterge întâi
  toate proiectele/task-urile existente. Tolerează CSV fără ghilimele (ancore: datele și titlurile proiectelor).
  Nu sincronizează Outlook. Rulează-l doar la cererea explicită a utilizatorului.
- `ask-test.ts` — test rapid al căutării/răspunsului RAG din terminal (read-only).
- Scripturile nu sunt importate de aplicație; nu importa din `app/` decât tipuri pure (`import type`).
- Scripturile noi urmează același pattern și se documentează în secțiunea „Comenzi” din CLAUDE.md-ul root.
