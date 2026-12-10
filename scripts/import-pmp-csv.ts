// Import proiecte + task-uri dintr-un CSV cu o singură foaie (Tip = Proiect / Task / Milestone).
// Mod: actualizare + adăugare (potrivire după titlu); ce lipsește din fișier rămâne neatins.
// Implicit rulează în dry-run; scrierea doar cu --apply (face înainte backup JSON).
//   npx tsx scripts/import-pmp-csv.ts <fisier.csv> [--apply] [--replace] [--backup-dir <dir>] [--dump]
//   --replace = șterge toate proiectele/task-urile existente înainte de import (după backup)

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import type { DepartmentKey, PriorityKey, Project, TaskItem } from '../app/lib/pmp-types';

dotenv.config({ path: '.env.local' });

type Kind = 'Proiect' | 'Task' | 'Milestone';

interface Row {
  line: number;
  kind: Kind;
  title: string;
  project: string;
  parent: string;
  description: string;
  department: string;
  owner: string;
  status: string;
  priority: string;
  start: string;
  deadline: string;
  hours: string;
  blockedBy: string;
  coreTeam: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS: Kind[] = ['Proiect', 'Task', 'Milestone'];

function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

// Copie a normalizeDepartment() din app/lib/pmp-types.ts (scripturile nu importă cod din app/)
function toDepartment(raw: string): DepartmentKey | null {
  const c = norm(raw);
  if (c.includes('comunicare')) return 'Comunicare';
  if (c.includes('comunitat')) return 'Comunitati';
  if (c.includes('tehnic')) return 'Tehnic';
  if (c.includes('judet') || c.includes('coordonare')) return 'Coordonare Judeteana';
  if (c.includes('board') || c.includes('management') || c.includes('lider')) return 'Board';
  return null;
}

const PROJECT_STATUS: Record<string, Project['status']> = {
  activ: 'active', planificat: 'planned', finalizat: 'completed', 'in pauza': 'on_hold',
};
const TASK_STATUS: Record<string, TaskItem['status']> = {
  'de facut': 'todo', 'in lucru': 'in_progress', 'in review': 'waiting_review', gata: 'done',
};
const PRIORITY: Record<string, PriorityKey> = {
  low: 'low', medium: 'medium', high: 'high', urgent: 'urgent',
};

// CSV-ul nu are ghilimele, iar titlurile/descrierile conțin virgule. Ancore:
// cele două date consecutive (Data start, Deadline) și titlurile proiectelor.
function parseCsv(text: string): { rows: Row[]; errors: string[] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const errors: string[] = [];
  const raw: { line: number; tokens: string[] }[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim()) raw.push({ line: i + 1, tokens: lines[i].split(',') });
  }

  // Pas 1: rândurile Proiect au forma Tip,Titlu,,,Descriere,... → aflăm titlurile proiectelor
  const projectTitles: string[] = [];
  for (const { tokens } of raw) {
    if (tokens[0] !== 'Proiect') continue;
    const front = tokens.slice(1).join(',');
    const idx = front.indexOf(',,,');
    if (idx > 0) projectTitles.push(front.slice(0, idx).trim());
  }
  projectTitles.sort((a, b) => b.length - a.length);

  const rows: Row[] = [];
  for (const { line, tokens } of raw) {
    const kind = tokens[0] as Kind;
    if (!KINDS.includes(kind)) {
      errors.push(`L${line}: Tip necunoscut „${tokens[0]}”`);
      continue;
    }
    let d = -1;
    for (let i = tokens.length - 2; i >= 1; i--) {
      if (DATE_RE.test(tokens[i]) && DATE_RE.test(tokens[i + 1])) { d = i; break; }
    }
    if (d < 6) {
      errors.push(`L${line}: nu găsesc Data start + Deadline`);
      continue;
    }
    const n = tokens.length;
    const tail = {
      department: tokens[d - 4], owner: tokens[d - 3], status: tokens[d - 2], priority: tokens[d - 1],
      start: tokens[d], deadline: tokens[d + 1], hours: tokens[d + 2] ?? '',
      blockedBy: tokens.slice(d + 3, n - 1).join(',').trim(), coreTeam: tokens[n - 1] ?? '',
    };
    const front = tokens.slice(1, d - 4).join(',');

    let title = '';
    let project = '';
    let parent = '';
    let description = '';
    if (kind === 'Proiect') {
      const idx = front.indexOf(',,,');
      title = front.slice(0, idx);
      description = front.slice(idx + 3);
    } else {
      const p = projectTitles.find((t) => front.includes(`,${t},`));
      if (!p) {
        errors.push(`L${line}: nu găsesc proiectul în rând`);
        continue;
      }
      const at = front.indexOf(`,${p},`);
      title = front.slice(0, at);
      project = p;
      const rest = front.slice(at + p.length + 2); // „TaskPărinte,Descriere”
      const comma = rest.indexOf(',');
      parent = rest.slice(0, comma);
      description = rest.slice(comma + 1);
    }
    rows.push({ line, kind, title: title.trim(), project, parent: parent.trim(), description: description.trim(), ...tail });
  }
  return { rows, errors };
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  const apply = args.includes('--apply');
  // --replace: șterge TOATE proiectele și task-urile existente (după backup), apoi importă
  const replace = args.includes('--replace');
  const bdIdx = args.indexOf('--backup-dir');
  const backupDir = bdIdx >= 0 ? args[bdIdx + 1] : path.resolve('.');
  if (!file) throw new Error('Folosire: npx tsx scripts/import-pmp-csv.ts <fisier.csv> [--apply]');

  const { rows, errors } = parseCsv(fs.readFileSync(file, 'utf8'));
  if (args.includes('--dump')) {
    for (const r of rows) {
      console.log(`L${r.line} [${r.kind}] ${r.title} | P: ${r.project || '-'} | ${r.department} | ${r.owner || '-'} | ${r.status || '-'} | ${r.priority || '-'} | ${r.start}→${r.deadline} | ${r.hours || '-'}h | blocat: ${r.blockedBy || '-'} | core: ${r.coreTeam || '-'}`);
    }
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
  const [peopleRes, projRes, taskRes] = await Promise.all([
    supabase.from('people').select('id, full_name'),
    supabase.from('projects').select('*'),
    supabase.from('tasks').select('*'),
  ]);
  if (peopleRes.error || projRes.error || taskRes.error) {
    throw new Error(peopleRes.error?.message || projRes.error?.message || taskRes.error?.message);
  }
  const people = peopleRes.data ?? [];
  const existingProjects = (projRes.data ?? []) as Project[];
  const existingTasks = (taskRes.data ?? []) as TaskItem[];

  // Persoane: potrivire pe nume în orice ordine a cuvintelor
  const personKey = (s: string) => norm(s).split(' ').sort().join(' ');
  const personByName = new Map(people.map((p) => [personKey(p.full_name), p.id as string]));
  const warnings: string[] = [];
  const resolvePerson = (name: string, line: number): string | null => {
    if (!name) return null;
    const id = personByName.get(personKey(name));
    if (!id) warnings.push(`L${line}: responsabilul „${name}” nu există în People → rămâne neasignat`);
    return id ?? null;
  };

  // Validare + mapare
  const titleCount = new Map<string, number>();
  for (const r of rows) titleCount.set(norm(r.title), (titleCount.get(norm(r.title)) ?? 0) + 1);
  for (const [t, c] of titleCount) if (c > 1) errors.push(`Titlu duplicat (${c}x): ${t}`);

  const projectRows = rows.filter((r) => r.kind === 'Proiect');
  const itemRows = rows.filter((r) => r.kind !== 'Proiect');
  const allTitles = new Set(rows.map((r) => norm(r.title)));

  for (const r of rows) {
    if (!r.title) errors.push(`L${r.line}: titlu gol`);
    if (!toDepartment(r.department)) errors.push(`L${r.line}: departament necunoscut „${r.department}”`);
    if (r.blockedBy && !allTitles.has(norm(r.blockedBy))) {
      errors.push(`L${r.line}: „Blocat de” nu corespunde niciunui titlu: „${r.blockedBy}”`);
    }
    if (r.kind === 'Proiect' && r.status && !PROJECT_STATUS[norm(r.status)]) {
      errors.push(`L${r.line}: status proiect necunoscut „${r.status}”`);
    }
    if (r.kind !== 'Proiect' && r.status && !TASK_STATUS[norm(r.status)]) {
      errors.push(`L${r.line}: status task necunoscut „${r.status}”`);
    }
    if (r.priority && !PRIORITY[norm(r.priority)]) errors.push(`L${r.line}: prioritate necunoscută „${r.priority}”`);
    if (r.hours && Number.isNaN(Number(r.hours))) errors.push(`L${r.line}: ore estimate invalide „${r.hours}”`);
    if (r.parent && !itemRows.some((x) => norm(x.title) === norm(r.parent))) {
      errors.push(`L${r.line}: task părinte inexistent „${r.parent}”`);
    }
  }

  const projByTitle = new Map(replace ? [] : existingProjects.map((p) => [norm(p.title), p]));
  const taskKey = (projectId: string | null, title: string) => `${projectId ?? '-'}|${norm(title)}`;
  const taskByKey = new Map(replace ? [] : existingTasks.map((t) => [taskKey(t.project_id, t.title), t]));

  const projNew = projectRows.filter((r) => !projByTitle.has(norm(r.title)));
  const projUpd = projectRows.length - projNew.length;
  let taskNew = 0;
  let taskUpd = 0;
  for (const r of itemRows) {
    const p = projByTitle.get(norm(r.project));
    if (p && taskByKey.has(taskKey(p.id, r.title))) taskUpd++;
    else taskNew++;
  }

  console.log(`Rânduri citite: ${rows.length} (${projectRows.length} proiecte, ${itemRows.length} task-uri/milestone-uri)`);
  console.log(`În baza de date acum: ${existingProjects.length} proiecte, ${existingTasks.length} task-uri, ${people.length} persoane`);
  if (replace) console.log(`--replace: se vor șterge ${existingProjects.length} proiecte și ${existingTasks.length} task-uri existente`);
  console.log(`Proiecte: ${projNew.length} noi, ${projUpd} actualizate`);
  console.log(`Task-uri: ${taskNew} noi, ${taskUpd} actualizate`);
  // avertismentele de persoane se adună la rezolvare; le pre-calculăm aici
  for (const r of rows) resolvePerson(r.owner, r.line);
  const uniqWarnings = [...new Set(warnings)];
  if (uniqWarnings.length) console.log(`\nAvertismente (${uniqWarnings.length}):\n  ` + uniqWarnings.join('\n  '));
  if (errors.length) {
    console.log(`\nERORI (${errors.length}):\n  ` + errors.join('\n  '));
    console.log('\nNu scriu nimic până nu sunt corectate erorile.');
    process.exit(1);
  }
  if (!apply) {
    console.log('\nDry-run: nimic nu a fost scris. Rulează cu --apply pentru import.');
    return;
  }

  // Backup
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `pmp-backup-${stamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify({ projects: existingProjects, tasks: existingTasks }, null, 2));
  console.log(`\nBackup: ${backupFile}`);

  if (replace) {
    const outlookLinked = existingTasks.filter((t) => t.outlook_event_id).map((t) => t.title);
    // întâi rupem legăturile interne (FK pe aceeași tabelă), apoi ștergem
    for (const t of existingTasks) {
      if (t.parent_task_id || t.blocked_by_id) {
        await supabase.from('tasks').update({ parent_task_id: null, blocked_by_id: null }).eq('id', t.id);
      }
    }
    for (const p of existingProjects) {
      if (p.blocked_by_project_id) {
        await supabase.from('projects').update({ blocked_by_project_id: null }).eq('id', p.id);
      }
    }
    if (existingTasks.length) {
      const { error } = await supabase.from('tasks').delete().in('id', existingTasks.map((t) => t.id));
      if (error) throw new Error(`Ștergere task-uri: ${error.message}`);
    }
    if (existingProjects.length) {
      const { error } = await supabase.from('projects').delete().in('id', existingProjects.map((p) => p.id));
      if (error) throw new Error(`Ștergere proiecte: ${error.message}`);
    }
    console.log(`Șterse: ${existingProjects.length} proiecte, ${existingTasks.length} task-uri`);
    if (outlookLinked.length) {
      console.log(`Atenție: evenimentele Outlook ale acestor task-uri rămân în calendar: ${outlookLinked.join('; ')}`);
    }
  }

  const now = new Date().toISOString();
  const silentPerson = (name: string) => (name ? personByName.get(personKey(name)) ?? null : null);

  // 1) Proiecte
  const projectIdByTitle = new Map<string, string>();
  for (const r of projectRows) {
    const fields = {
      title: r.title,
      description: r.description || null,
      department: toDepartment(r.department)!,
      owner_id: silentPerson(r.owner),
      status: PROJECT_STATUS[norm(r.status)] ?? 'planned',
      is_core_team: norm(r.coreTeam) === 'da',
      start_date: r.start || null,
      deadline: r.deadline || null,
      updated_at: now,
    };
    const existing = projByTitle.get(norm(r.title));
    if (existing) {
      const { error } = await supabase.from('projects').update(fields).eq('id', existing.id);
      if (error) throw new Error(`Proiect „${r.title}”: ${error.message}`);
      projectIdByTitle.set(norm(r.title), existing.id);
    } else {
      const { data, error } = await supabase.from('projects').insert({ ...fields, progress: 0 }).select('id').single();
      if (error || !data) throw new Error(`Proiect „${r.title}”: ${error?.message}`);
      projectIdByTitle.set(norm(r.title), data.id as string);
    }
  }

  // 2) Task-uri și milestone-uri
  const taskIdByTitle = new Map<string, string>();
  for (const r of itemRows) {
    const projectId = projectIdByTitle.get(norm(r.project)) ?? null;
    const status = TASK_STATUS[norm(r.status)] ?? 'todo';
    const existing = taskByKey.get(taskKey(projectId, r.title));
    const fields = {
      project_id: projectId,
      title: r.title,
      description: r.description || null,
      type: r.kind === 'Milestone' ? 'milestone' : 'task',
      status,
      priority: PRIORITY[norm(r.priority)] ?? 'medium',
      estimated_hours: r.hours ? Math.max(0.5, Number(r.hours)) : 1,
      assignee_id: silentPerson(r.owner),
      department: toDepartment(r.department)!,
      start_date: r.start || null,
      deadline: r.deadline || null,
      completed_at:
        status === 'done' ? (existing?.status === 'done' ? existing.completed_at ?? now : now) : null,
    };
    if (existing) {
      const { error } = await supabase.from('tasks').update(fields).eq('id', existing.id);
      if (error) throw new Error(`Task „${r.title}”: ${error.message}`);
      taskIdByTitle.set(norm(r.title), existing.id);
    } else {
      const { data, error } = await supabase.from('tasks').insert(fields).select('id').single();
      if (error || !data) throw new Error(`Task „${r.title}”: ${error?.message}`);
      taskIdByTitle.set(norm(r.title), data.id as string);
    }
  }

  // 3) Dependențe (Blocat de, Task părinte) — după ce există toate id-urile
  for (const r of rows) {
    if (!r.blockedBy && !r.parent) continue;
    const key = norm(r.title);
    if (r.kind === 'Proiect') {
      const blocker = projectIdByTitle.get(norm(r.blockedBy));
      if (!blocker) {
        warnings.push(`L${r.line}: un proiect poate fi blocat doar de alt proiect → ignorat`);
        continue;
      }
      await supabase.from('projects').update({ blocked_by_project_id: blocker }).eq('id', projectIdByTitle.get(key)!);
    } else {
      const updates: Record<string, string | null> = {};
      if (r.blockedBy) updates.blocked_by_id = taskIdByTitle.get(norm(r.blockedBy)) ?? null;
      if (r.parent) updates.parent_task_id = taskIdByTitle.get(norm(r.parent)) ?? null;
      const { error } = await supabase.from('tasks').update(updates).eq('id', taskIdByTitle.get(key)!);
      if (error) throw new Error(`Dependențe „${r.title}”: ${error.message}`);
    }
  }

  // 4) Progres proiecte — aceeași formulă ca app/lib/server/pmp/progress.ts (ponderat după durată)
  const { data: fresh } = await supabase
    .from('tasks')
    .select('id, project_id, parent_task_id, type, status, is_milestone_approved, start_date, deadline');
  for (const projectId of projectIdByTitle.values()) {
    const all = (fresh ?? []).filter((t) => t.project_id === projectId);
    const roots = all.filter((t) => !t.parent_task_id);
    let total = 0;
    let done = 0;
    for (const t of roots) {
      let w = 1;
      if (t.start_date && t.deadline && t.deadline >= t.start_date) {
        w = Math.max(1, Math.round((Date.parse(t.deadline) - Date.parse(t.start_date)) / 86400000) + 1);
      }
      total += w;
      if (t.status === 'done' || (t.type === 'milestone' && t.is_milestone_approved)) done += w;
      else {
        const subs = all.filter((s) => s.parent_task_id === t.id);
        if (subs.length) done += (w * subs.filter((s) => s.status === 'done').length) / subs.length;
      }
    }
    const progress = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
    await supabase.from('projects').update({ progress }).eq('id', projectId);
  }

  console.log('\nImport terminat.');
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : 'Eroare necunoscută la import');
  process.exit(1);
});
