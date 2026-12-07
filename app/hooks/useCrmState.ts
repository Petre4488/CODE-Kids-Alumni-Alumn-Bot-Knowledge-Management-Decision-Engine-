'use client';

import { useState } from 'react';
import { DEPARTMENTS, Person, TaskItem } from '../lib/pmp-types';

export type CrmSubTab = 'people' | 'resources' | 'events' | 'partners';

/** Starea tab-ului CRM; stă în pagină ca filtrele să rămână la schimbarea tab-ului. */
export function useCrmState(tasks: TaskItem[], reload: () => Promise<void>) {
  const [crmTab, setCrmTab] = useState<CrmSubTab>('people');
  const [crmSearch, setCrmSearch] = useState('');
  const [crmDeptFilter, setCrmDeptFilter] = useState<string>('');
  const [copiedPersonId, setCopiedPersonId] = useState<string | null>(null);

  function copyPersonSummary(person: Person) {
    const personTasks = tasks.filter(
      (t) => t.assignee_id === person.id && t.status !== 'done'
    );
    const lines = [
      `👤 *Status Săptămânal — ${person.full_name}* (${person.role} · ${DEPARTMENTS[person.department]?.label || person.department})`,
      ...(personTasks.length
        ? personTasks.map(
            (t) => `• [${t.status}] ${t.title}${t.deadline ? ` — termen ${t.deadline}` : ''}`
          )
        : ['• Niciun task activ asignat momentan.']),
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedPersonId(person.id);
    setTimeout(() => setCopiedPersonId(null), 2000);
  }

  async function handleRoleChange(personId: string, newRole: string) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_person_role',
        id: personId,
        role: newRole,
      }),
    });
    await reload();
  }

  return {
    crmTab,
    setCrmTab,
    crmSearch,
    setCrmSearch,
    crmDeptFilter,
    setCrmDeptFilter,
    copiedPersonId,
    copyPersonSummary,
    handleRoleChange,
  };
}

export type CrmState = ReturnType<typeof useCrmState>;
