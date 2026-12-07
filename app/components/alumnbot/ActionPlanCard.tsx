'use client';

// Cardul de aprobare a planului AI: proiect + task-uri, nimic salvat fără aprobare.

import { DEPARTMENTS, DepartmentKey, Person, Project } from '../../lib/pmp-types';
import type { MainTab } from '../../lib/ui-types';
import type { Message } from './types';
import type { ActionPlans } from '../../hooks/useActionPlans';

interface ActionPlanCardProps {
  msg: Message;
  people: Person[];
  projects: Project[];
  onNavigateTab?: (tab: MainTab) => void;
  plans: ActionPlans;
}

export function ActionPlanCard({ msg, people, projects, onNavigateTab, plans }: ActionPlanCardProps) {
  const {
    approvingMsgId,
    updateMessagePlan,
    updatePlanTask,
    handleApprovePlan,
  } = plans;

  if (!msg.actionPlan) return null;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-emerald-500/30 bg-zinc-950 text-xs">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-emerald-500/10 px-3.5 py-2">
        <span className="font-semibold text-emerald-300">
          ✦ {msg.actionPlan.summary}
        </span>
        <span className="font-mono text-[10px] text-zinc-400">
          {msg.actionPlan.tasks.filter((t) => t.selected).length}/
          {msg.actionPlan.tasks.length} selectate
        </span>
      </div>

      {!msg.planApproved && (
        <div className="space-y-2 border-b border-zinc-800 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-400">Proiect:</span>
            <div className="flex rounded-lg bg-zinc-900 p-0.5 text-[11px]">
              {[
                { id: 'new', label: '+ Nou' },
                { id: 'existing', label: 'Existent' },
                { id: 'none', label: '⚡ Ad-hoc' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    updateMessagePlan(msg.id, (pl) => ({
                      ...pl,
                      project: {
                        ...pl.project,
                        mode: opt.id as 'new' | 'existing' | 'none',
                      },
                    }))
                  }
                  className={`rounded px-2 py-0.5 font-medium ${
                    msg.actionPlan!.project.mode === opt.id
                      ? 'bg-zinc-700 text-white'
                      : 'text-zinc-500'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {msg.actionPlan.project.mode === 'new' && (
            <div className="grid gap-1.5 sm:grid-cols-[1fr_130px_auto]">
              <input
                type="text"
                value={msg.actionPlan.project.title}
                onChange={(e) =>
                  updateMessagePlan(msg.id, (pl) => ({
                    ...pl,
                    project: { ...pl.project, title: e.target.value },
                  }))
                }
                placeholder="Titlu proiect nou..."
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-100"
              />
              <select
                value={msg.actionPlan.project.department}
                onChange={(e) =>
                  updateMessagePlan(msg.id, (pl) => ({
                    ...pl,
                    project: {
                      ...pl.project,
                      department: e.target.value as DepartmentKey,
                    },
                  }))
                }
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
              >
                {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                  <option key={k} value={k}>
                    {DEPARTMENTS[k].label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  updateMessagePlan(msg.id, (pl) => ({
                    ...pl,
                    project: {
                      ...pl.project,
                      is_core_team: !pl.project.is_core_team,
                    },
                  }))
                }
                className={`rounded-lg border px-2 py-1 text-[11px] ${
                  msg.actionPlan.project.is_core_team
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-zinc-700 text-zinc-400'
                }`}
              >
                ✦ Core
              </button>
            </div>
          )}

          {msg.actionPlan.project.mode === 'existing' && (
            <select
              value={msg.actionPlan.project.existing_project_id || ''}
              onChange={(e) =>
                updateMessagePlan(msg.id, (pl) => ({
                  ...pl,
                  project: {
                    ...pl.project,
                    existing_project_id: e.target.value || null,
                  },
                }))
              }
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-zinc-200"
            >
              <option value="">Alege proiectul existent...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({DEPARTMENTS[p.department]?.label})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="divide-y divide-zinc-800/80 px-3.5">
        {msg.actionPlan.tasks.map((t) => (
          <div
            key={t.id}
            className={`py-2 ${t.selected ? '' : 'opacity-45'}`}
          >
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                disabled={Boolean(msg.planApproved)}
                checked={t.selected}
                onChange={(e) =>
                  updatePlanTask(msg.id, t.id, {
                    selected: e.target.checked,
                  })
                }
                className="mt-1 h-3.5 w-3.5 accent-emerald-500"
              />
              <div className="min-w-0 flex-1 space-y-1">
                {msg.planApproved ? (
                  <div className="font-medium text-zinc-200">{t.title}</div>
                ) : (
                  <input
                    type="text"
                    value={t.title}
                    onChange={(e) =>
                      updatePlanTask(msg.id, t.id, {
                        title: e.target.value,
                      })
                    }
                    className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 font-medium text-zinc-100 focus:border-zinc-700 focus:bg-zinc-900 focus:outline-none"
                  />
                )}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                  {!msg.planApproved && people.length > 0 ? (
                    <select
                      value={t.assignee_id || ''}
                      onChange={(e) => {
                        const nextId = e.target.value || null;
                        const found = people.find((p) => p.id === nextId);
                        updatePlanTask(msg.id, t.id, {
                          assignee_id: nextId,
                          assignee_name: found?.full_name || null,
                        });
                      }}
                      className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-200"
                    >
                      <option value="">Nealocat</option>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({p.role})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span>👤 {t.assignee_name || 'Nealocat'}</span>
                  )}
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5">
                    {DEPARTMENTS[t.department]?.label || t.department}
                  </span>
                  {t.deadline && (
                    <span className="font-mono">📅 {t.deadline}</span>
                  )}
                  {!msg.planApproved && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePlanTask(msg.id, t.id, {
                          needs_pm_sync: !t.needs_pm_sync,
                        })
                      }
                      className={`rounded px-1.5 py-0.5 ${
                        t.needs_pm_sync
                          ? 'bg-violet-500/25 text-violet-200'
                          : 'bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      💬 Vlad PM
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-900/70 px-3.5 py-2">
        {msg.planApproved ? (
          <>
            <span className="font-medium text-emerald-400">
              {msg.planResultText || '✓ Adăugat!'}
            </span>
            {onNavigateTab && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('tasks')}
                  className="rounded bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
                >
                  Vezi în Task-uri →
                </button>
                {msg.actionPlan.project.mode !== 'none' && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('workspace')}
                    className="rounded bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
                  >
                    Proiecte →
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <span className="text-[11px] text-zinc-500">
              Nu se salvează nimic până nu aprobi
            </span>
            <button
              type="button"
              disabled={approvingMsgId === msg.id}
              onClick={() => handleApprovePlan(msg)}
              className="rounded-lg bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              {approvingMsgId === msg.id
                ? 'Salvez...'
                : `✓ Aprobă și adaugă (${
                    msg.actionPlan.tasks.filter((t) => t.selected).length
                  })`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
