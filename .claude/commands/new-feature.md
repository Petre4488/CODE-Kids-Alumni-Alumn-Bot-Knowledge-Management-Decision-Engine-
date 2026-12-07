---
description: Pașii standard pentru adăugarea unui feature nou în Alumn-Bot CRM
argument-hint: <descrierea feature-ului>
---

Implementează feature-ul: **$ARGUMENTS**

Urmează pașii în ordine. Nu sări peste verificare.

1. **Clarifică scopul.** Reformulează feature-ul în 2–3 propoziții (ce, pentru cine, unde apare în UI).
   Dacă lipsesc decizii care schimbă implementarea (ex. ce date se salvează, cine are acces), întreabă înainte de cod.
2. **Citește contextul.** CLAUDE.md-ul din root plus cele din modulele atinse (`app/api`, `app/components`,
   `app/lib`, `scripts`). Pentru orice API Next folosit (route handlers, `params`, caching, `next/dynamic`),
   citește ghidul relevant din `node_modules/next/dist/docs/`.
3. **Caută ce poți refolosi.** Tipuri și constante în `app/lib/pmp-types.ts`, acțiuni existente în
   `app/lib/server/pmp/`, logica de modele în `app/lib/model-router.ts`, componente/modale similare în
   `app/components/`. Nu duplica.
4. **Date (Supabase).** Dacă e nevoie de tabel, coloană, index sau RPC nou: scrie SQL-ul și cere-i
   utilizatorului să-l ruleze în Supabase (în repo nu există migrații). Nu presupune că schema există deja.
5. **Tipuri.** Adaugă/actualizează tipurile de domeniu în `app/lib/pmp-types.ts` (snake_case ca în DB).
6. **Backend.** CRUD CRM/PM → acțiune nouă: nume în `PmpAction`, handler în `app/lib/server/pmp/`, intrare în `HANDLERS` din `app/api/pmp/route.ts`.
   Altceva → rută nouă `app/api/<nume>/route.ts` după pattern-ul din `app/api/CLAUDE.md`
   (`getSupabase()`/`getAzureClient()` în handler, `try/catch`, erori în română, validarea body-ului).
7. **UI.** Componentă nouă în `app/components/` (`'use client'`, named export, Tailwind, texte în română),
   conectată în `app/page.tsx` sau în view-ul părinte; datele prin `fetch('/api/...')` și props.
   Nu umfla `AlumnBotView.tsx` / `WorkspaceView.tsx` cu logică nouă: piese noi în `alumnbot/` / `workspace/`, stare în `app/hooks/`.
8. **AI (doar dacă e cazul).** Alege cel mai ieftin mod suficient (`rapid` implicit), actualizează
   `app/lib/system-prompt.ts` păstrând tag-urile și formatele existente, loghează tokenuri/cost
   ca rutele existente și respectă guardrails-urile (human-in-the-loop, fără verdicte despre membri).
9. **Secrete & env.** Nicio cheie în cod client. Variabile noi → `.env.local` + README (secțiunea 7).
10. **Verificare.** Rulează și repară până trec:
    ```bash
    npm run typecheck
    npm run lint
    npm run build
    ```
    Apoi spune-i utilizatorului ce să testeze manual în `npm run dev` (flux, tab, date de test).
11. **Documentare.** Actualizează README (funcționalități / structură) și CLAUDE.md-ul modulului dacă
    feature-ul introduce o regulă nouă. Rezumă la final fișierele schimbate și orice SQL de rulat.
    Nu face commit sau push fără cerere explicită.
