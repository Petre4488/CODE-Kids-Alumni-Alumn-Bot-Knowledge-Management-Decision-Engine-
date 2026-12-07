# app/api — Route Handlers (server)

Fiecare endpoint = `app/api/<nume>/route.ts` cu exporturi `GET` / `POST` / `PATCH` / `DELETE`.
Verifică semnăturile în `node_modules/next/dist/docs/` (Next 16). Exemplu: în rutele dinamice
`params` e Promise — `{ params }: { params: Promise<{ id: string }> }` + `const { id } = await params;`
(vezi `sessions/[id]/route.ts`).

## Pattern obligatoriu
- `NextRequest` / `NextResponse` din `next/server`.
- Clienții vin din `lib/server/clients.ts` (`getSupabase()`, `getAzureClient()`) și se creează în handler,
  nu la nivel de modul (evită erori la build când lipsesc env-uri). Unele rute vechi încă au propriul client.
- Refolosește `lib/server/`: `rag.ts` (embedding + căutare), `web-search.ts` (Tavily),
  `usage.ts` (cost + `chat_logs`). Ruta orchestrează; prompturile și logica stau în `lib/server/`.
- Tot handler-ul în `try/catch`; eroare → `NextResponse.json({ error: message }, { status })`,
  cu `err instanceof Error ? err.message : '<mesaj în română>'`.
- Validează și normalizează explicit body-ul (default-uri, `Number(...)`, `Array.isArray`, enum-uri
  restrânse) — vezi `sessions/route.ts`. Departamente prin `normalizeDepartment()`.

## Rute existente
- `ask/` — chat RAG hibrid + auto-escaladare + `/web`; `decision/` — motor SWOT iterativ.
- `notes/` — salvare notițe confirmate în `memory_notes` (cu embedding).
- `sessions/`, `sessions/[id]/` — persistența chat-urilor și a `decision_state`.
- `pmp/` — **toate** operațiile CRM/PM într-un singur `POST` cu dispatch pe `body.action`
  (`create_task`, `update_project`, `import_excel`, `execute_ai_plan`, …); `GET` = dataset complet.
  Handler-ele stau în `lib/server/pmp/` pe domenii (`projects`, `tasks`, `task-bulk`, `notes`, `people`,
  `import`, `crm`). Acțiune nouă = nume în `PmpAction` (`lib/pmp-types.ts`) + `PmpHandler` în fișierul
  domeniului + intrare în `HANDLERS` din `pmp/route.ts`; nu crea rute paralele pentru CRUD PMP.
- `pmp/extract-actions/` — extragere de acțiuni cu LLM; `docs/` — șabloane DOCX/XLSX (Storage
  `doc-templates`) și generare; `outlook/` — OAuth Microsoft + evenimente (logica în `lib/outlook-graph.ts`).

## LLM
- Alege modelul prin `resolveModelConfig()` din `lib/model-router.ts`; curăță răspunsul cu
  `stripThinkingBlock()`; promptul de bază e `ALUMNI_PM_SYSTEM_PROMPT`.
- Loghează tokenuri și cost cu `estimateCostUsd()` + `logChatUsage()` (`lib/server/usage.ts`).
- Tavily doar când utilizatorul a activat `/web`. Cheile nu ajung niciodată în răspunsul JSON.

## Tipuri exportate din rute
Tipurile exportate aici (ex. `ExtractedActionProposal`) se importă în client doar cu `import type`. Dacă le folosesc mai multe module, mută-le în `app/lib/`.
