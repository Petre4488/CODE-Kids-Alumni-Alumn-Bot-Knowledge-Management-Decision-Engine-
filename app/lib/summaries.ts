// Zonă: shared — textele copiate în clipboard (WhatsApp). Fiecare ecran are formatul lui.

import { DEPARTMENTS, DepartmentKey, Person, Project, TaskItem } from './pmp-types';

/** Dashboard → butonul „Summary” de pe un departament. */
export function buildWeeklySummary(
  deptKey: DepartmentKey,
  { people, projects, tasks }: { people: Person[]; projects: Project[]; tasks: TaskItem[] }
): string {
  const personMap = new Map(people.map((p) => [p.id, p]));
  const meta = DEPARTMENTS[deptKey];
  const coord = people.find(
    (p) => p.department === deptKey && p.role === 'Coordonator'
  );
  const deptProjects = projects.filter(
    (p) => p.department === deptKey && p.status === 'active'
  );
  const deptTasks = tasks.filter(
    (t) => t.department === deptKey && t.status !== 'done'
  );
  const avgProgress = deptProjects.length
    ? Math.round(
        deptProjects.reduce((acc, p) => acc + p.progress, 0) / deptProjects.length
      )
    : 0;

  const lines = [
    `📌 *Weekly Summary — ${meta.label}* (${new Date().toLocaleDateString('ro-RO')})`,
    coord ? `👤 Coordonator: ${coord.full_name}` : null,
    `📊 Progres mediu proiecte active: *${avgProgress}%* (${deptProjects.length} active)`,
    '',
    '*Proiecte în derulare:*',
    ...(deptProjects.length
      ? deptProjects.map((p) => `• ${p.title} — ${p.progress}% (Termen: ${p.deadline || 'N/A'})`)
      : ['• Niciun proiect activ']),
    '',
    '*Task-uri & Milestone-uri deschise:*',
    ...(deptTasks.length
      ? deptTasks.map((t) => {
          const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
          return `• [${t.type === 'milestone' ? 'MILESTONE' : t.status}] ${t.title}${
            assignee ? ` (@${assignee})` : ''
          }${t.deadline ? ` — termen ${t.deadline}` : ''}`;
        })
      : ['• Toate task-urile curente sunt finalizate!']),
  ].filter((l) => l !== null);

  return lines.join('\n');
}

/** Workspace → rezumatul departamentului selectat. */
export function buildDepartmentSummary(
  deptKey: DepartmentKey,
  { people, projects, tasks }: { people: Person[]; projects: Project[]; tasks: TaskItem[] }
): string {
  const personMap = new Map(people.map((p) => [p.id, p]));
  const meta = DEPARTMENTS[deptKey];
  const coord = people.find(
    (p) =>
      p.department === deptKey &&
      (p.role === 'Coordonator' || (deptKey === 'Board' && p.role === 'Lider'))
  );
  const deptProjects = projects.filter(
    (p) => p.department === deptKey && p.status === 'active'
  );
  const deptTasks = tasks.filter(
    (t) => t.department === deptKey && t.status !== 'done'
  );
  const avgProgress = deptProjects.length
    ? Math.round(
        deptProjects.reduce((acc, p) => acc + p.progress, 0) / deptProjects.length
      )
    : 0;

  const lines = [
    `📌 *Weekly Summary — ${meta.label}* (${new Date().toLocaleDateString('ro-RO')})`,
    coord ? `👤 Coordonator: ${coord.full_name}` : null,
    `📊 Progres mediu proiecte active: *${avgProgress}%*`,
    '',
    '*Proiecte:*',
    ...(deptProjects.length
      ? deptProjects.map((p) => `• ${p.title} — ${p.progress}%`)
      : ['• Niciun proiect activ']),
    '',
    '*Task-uri deschise:*',
    ...(deptTasks.length
      ? deptTasks.map((t) => {
          const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
          return `• ${t.title}${assignee ? ` (@${assignee})` : ''}${t.deadline ? ` — ${t.deadline}` : ''}`;
        })
      : ['• Totul finalizat!']),
  ].filter((l) => l !== null);

  return lines.join('\n');
}

/** Task-uri → agenda de sync cu Vlad (PM). Primește doar task-urile rădăcină. */
export function buildVladAgenda(rootTasks: TaskItem[], projects: Project[]): string {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const pmTasks = rootTasks.filter((t) => t.status !== 'done' && t.needs_pm_sync);
  const lines = [
    `💬 *Agendă Sync cu Vlad (PM)* — ${new Date().toLocaleDateString('ro-RO')}`,
    '',
    ...(pmTasks.length
      ? pmTasks.map((t) => {
          const proj = t.project_id ? projectMap.get(t.project_id)?.title : 'Ad-hoc';
          return `• [${DEPARTMENTS[t.department]?.label}] ${t.title} (${proj}${
            t.deadline ? ` · termen ${t.deadline}` : ''
          })`;
        })
      : ['• Niciun punct marcat momentan.']),
  ];

  return lines.join('\n');
}
