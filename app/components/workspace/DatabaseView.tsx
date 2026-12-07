'use client';

import { DEPARTMENTS, PRIORITY_META, Person, Project, TaskItem } from '../../lib/pmp-types';

interface DatabaseViewProps {
  visibleTasks: TaskItem[];
  personMap: Map<string, Person>;
  projectMap: Map<string, Project>;
  onOpenTaskModal: (task: TaskItem) => void;
}

export function DatabaseView({
  visibleTasks,
  personMap,
  projectMap,
  onOpenTaskModal,
}: DatabaseViewProps) {
  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-white/[0.06] bg-[#13151A]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/[0.06] text-[11px] text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Titlu</th>
              <th className="px-4 py-3 font-medium">Proiect</th>
              <th className="px-4 py-3 font-medium">Prioritate</th>
              <th className="px-4 py-3 font-medium">Responsabil</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Deadline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {visibleTasks.map((t) => {
              const prio = PRIORITY_META[t.priority || 'medium'];
              const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
              return (
                <tr
                  key={t.id}
                  onClick={() => onOpenTaskModal(t)}
                  className="cursor-pointer transition hover:bg-white/[0.03]"
                >
                  <td className="px-4 py-2.5 font-medium text-zinc-200">
                    <span className="inline-flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${dept.dotBg}`} />
                      {t.parent_task_id ? '↳ ' : ''}
                      {t.title}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-zinc-500">
                    {t.project_id ? projectMap.get(t.project_id)?.title || '-' : '⚡ Ad-hoc'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[11px] ${prio.badgeText}`}>{prio.label}</span>
                  </td>
                  <td className="px-4 py-2.5 text-zinc-400">
                    {t.assignee_id ? personMap.get(t.assignee_id)?.full_name : 'Nealocat'}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-400">
                    {t.status}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">
                    {t.deadline || '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
