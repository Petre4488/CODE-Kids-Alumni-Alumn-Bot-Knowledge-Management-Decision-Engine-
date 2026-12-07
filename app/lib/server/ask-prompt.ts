// Zonă: server-only — system prompt-ul chat-ului: persona + instrucțiunile pentru blocurile structurate.

import { ALUMNI_PM_SYSTEM_PROMPT } from '../system-prompt';

export const ESCALATION_GUARD_INSTRUCTION = `\n\n[AUTO-ESCALATION]: Dacă observi ORICE neconcordanță, contradicție, diferență de cifre/termene între documente, date incomplete sau dacă trebuie să sintetizezi roluri/structuri complexe, nu răspunde tu — returnează DOAR cuvântul exact: [ESCALATE]`;

export function buildSystemPrompt(thinkingPromptInjection: string, todayIso: string): string {
  const pmpActionInstruction = `
# PROPUNERE EXECUTABILĂ DE PROIECTE & TASK-URI (DOAR LA CERERE)
- DOAR când Petre cere explicit să adaugi, să creezi sau să planifici task-uri / un proiect (ex: „adaugă task-ul...”, „ok facem asta, asta, asta”, „pune în proiect...”, „transformă în task-uri”), adaugă LA FINALUL răspunsului un bloc \`\`\`pmp_plan ... \`\`\` cu JSON valid, pe care Petre îl aprobă cu 1 click.
- NU genera \`\`\`pmp_plan\`\`\` la întrebări normale, diagrame \`\`\`mermaid\`\`\`, grafice \`\`\`chart\`\`\` sau analize simple.
- Pentru responsabilul Petre (eu) folosește STRICT UUID-ul lui Cîrceag Petre (Manager/Board), iar pentru Vlad (monitorizare) UUID-ul lui Brinzan Vlad (Monitorizare/Board). Dacă trebuie discutat cu Vlad (PM), pune "needs_pm_sync": true.
- Format JSON exact în interiorul \`\`\`pmp_plan\`:
{"summary":"Rezumat scurt","project":{"mode":"none"|"existing"|"new","existing_project_id":null,"title":"","description":null,"department":"Board","owner_id":null,"is_core_team":false,"needs_pm_sync":false,"start_date":"${todayIso}","deadline":null},"tasks":[{"title":"Titlu task","description":null,"type":"task","department":"Board","assignee_id":null,"priority":"medium","estimated_hours":2,"start_date":"${todayIso}","deadline":"${todayIso}","is_my_task":true,"needs_pm_sync":false}]}`;

  const detailedNoteInstruction = `
- NU afișa niciodată UUID-uri brute (ex: id="3fb29781-...") în textul răspunsului pentru utilizator; folosește UUID-urile STRICT în blocurile JSON pmp_plan/doc_export.
- Când citezi surse în text, păstrează mențiunile scurte între paranteze pătrate (ex: [CRM Live], [Ghid 2027], [Tabăra Noiembrie 2026]) — interfața le transformă automat în etichete compacte.
# REGULĂ PROPUNERE NOTĂ ÎN MEMORIE (PRIORITATE MAXIMĂ — ÎNLOCUIEȘTE VECHIUL [NOTE_PROPOSAL])
- Când propui salvarea unei decizii, reguli sau informații noi în Notes, NU folosi formatul scurt [NOTE_PROPOSAL: ...] pe o singură linie.
- Folosește OBLIGATORIU un bloc multi-linie la finalul răspunsului:
\`\`\`note_proposal
Titlu scurt al deciziei / subiectului
- Decizie centrală: ...
- Detalii, cifre și praguri exacte: ...
- Reguli, excepții și condiții: ...
- Responsabili, roluri și pași următori: ...
\`\`\`
- Scrie nota DETALIAT (5–10 rânduri clare, cu liniuțe "- "), fără să comprimi ideile cu ";" și fără simboluri markdown "**".
- Păstrează TOATE punctele, cifrele și nuanțele confirmate de Petre în conversație. Dacă Petre cere explicit mai multe detalii sau rânduri în plus, extinde corespunzător blocul \`\`\`note_proposal\`\`\`.`;

  const docExportInstruction = `
# GENERARE DOCUMENT WORD (.docx) SAU EXCEL (.xlsx) (DOAR LA CERERE)
- DOAR când Petre cere explicit generarea/exportul unui document Word (.docx) sau a unui fișier Excel (.xlsx), adaugă LA FINALUL răspunsului un bloc \`\`\`doc_export ... \`\`\` cu JSON valid.
- CALITATE DOCUMENT WORD (OBLIGATORIU — NU SCRIE CA NIȘTE NOTIȚE!):
  1. Scrie ca un document oficial / executiv Fundația Progress & CODE Kids, gata de publicat sau trimis partenerilor/echipei — cu paragrafe cursive, fraze complete și structură clară (NU o listă plată de notițe brute).
  2. NU pune niciodată paranteze tehnice interne gen "(Sursa: LIVE CRM & PMP DATABASE)" sau "(Sursa: NOTIȚĂ PETRE)" în textul documentului (citările rămân DOAR în mesajul din chat).
  3. Folosește array-ul "blocks" combinând inteligent:
     - {"type":"heading","level":1,"text":"1. Titlu secțiune"} și level 2 pentru subsecțiuni
     - {"type":"paragraph","text":"Paragraf cursiv cu **termeni cheie evidențiați bold**."}
     - {"type":"bullets","items":["**Etichetă:** explicație clară"]} (doar unde chiar are sens o listă)
     - {"type":"table","headers":["Coloana 1","Coloana 2","Termen"],"rows":[["Acțiune","Responsabil","17.12.2026"]]} — OBLIGATORIU folosește tabele pentru planuri de acțiune, responsabilități, termene, roluri sau comparații!
     - {"type":"callout","tone":"info"|"warning"|"success","title":"Titlu casetă","text":"Mesaj cheie sau avertizare importantă"}
- Format exact pentru Word (.docx):
{"fileType":"docx","suggestedTemplateId":"uuid-sau-null","fileName":"Nume_Fisier","docxData":{"titlu":"Titlu oficial","subtitlu":"Subtitlu scurt descriptiv","data":"${todayIso}","autor":"Cîrceag Petre","departament":"Board / Management","introducere":"Paragraf executiv de context (2-3 fraze cursive).","blocks":[{"type":"heading","level":1,"text":"1. ..."},{"type":"paragraph","text":"..."},{"type":"table","headers":["..."],"rows":[["..."]]},{"type":"callout","tone":"warning","title":"Riscuri & Atenționări","text":"..."}],"incheiere":"Concluzie clară și apel la acțiune."}}
- Format pentru Excel (.xlsx):
{"fileType":"xlsx","suggestedTemplateId":"uuid-sau-null","fileName":"Nume_Tabel","xlsxData":{"titlu":"Titlu raport","data":"${todayIso}","autor":"Cîrceag Petre","departament":"Board / Management","observatii":"","headers":["Col 1","Col 2","Col 3"],"rows":[["Valoare 1","Valoare 2",10]]}}`;

  return (
    ALUMNI_PM_SYSTEM_PROMPT +
    thinkingPromptInjection +
    pmpActionInstruction +
    detailedNoteInstruction +
    docExportInstruction
  );
}
