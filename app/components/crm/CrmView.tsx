'use client';

import type { CrmState, CrmSubTab } from '../../hooks/useCrmState';
import {
  DEPARTMENTS,
  DepartmentKey,
  EventItem,
  HIERARCHICAL_ROLES,
  PartnerItem,
  Person,
  ResourceItem,
} from '../../lib/pmp-types';

interface CrmViewProps {
  people: Person[];
  resources: ResourceItem[];
  events: EventItem[];
  partners: PartnerItem[];
  crm: CrmState;
  onOpenImport: () => void;
}

export function CrmView({ people, resources, events, partners, crm, onOpenImport }: CrmViewProps) {
  const {
    crmTab,
    setCrmTab,
    crmSearch,
    setCrmSearch,
    crmDeptFilter,
    setCrmDeptFilter,
    copiedPersonId,
    copyPersonSummary,
    handleRoleChange,
  } = crm;

  const filteredPeople = people.filter((p) => {
    const matchesDept = !crmDeptFilter || p.department === crmDeptFilter;
    const q = crmSearch.toLowerCase();
    const matchesQuery =
      !q ||
      p.full_name.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      (p.location || '').toLowerCase().includes(q) ||
      (p.skills || []).some((s) => s.toLowerCase().includes(q));
    return matchesDept && matchesQuery;
  });

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.03] p-0.5 text-xs">
          {[
            { id: 'people', label: `Oameni (${people.length})` },
            { id: 'resources', label: `Resurse (${resources.length})` },
            { id: 'events', label: `Evenimente (${events.length})` },
            { id: 'partners', label: `Parteneri (${partners.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCrmTab(t.id as CrmSubTab)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                crmTab === t.id
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenImport}
          className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-white"
        >
          + Import Sheets / Excel
        </button>
      </div>

      {crmTab === 'people' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={crmSearch}
              onChange={(e) => setCrmSearch(e.target.value)}
              placeholder="Caută după nume, rol, oraș..."
              className="min-w-[220px] flex-1 rounded-xl border border-white/[0.07] bg-[#15171D] px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
            />
            <select
              value={crmDeptFilter}
              onChange={(e) => setCrmDeptFilter(e.target.value)}
              className="rounded-xl border border-white/[0.07] bg-[#15171D] px-3 py-2 text-xs text-zinc-200"
            >
              <option value="">Toate departamentele</option>
              {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                <option key={k} value={k}>
                  {DEPARTMENTS[k].label}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.06] bg-[#15171D]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[11px] text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Nume &amp; Contact</th>
                  <th className="px-4 py-3 font-medium">Rol</th>
                  <th className="px-4 py-3 font-medium">Departament</th>
                  <th className="px-4 py-3 font-medium">Locație</th>
                  <th className="px-4 py-3 font-medium">Detalii</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredPeople.map((p) => {
                  const meta = DEPARTMENTS[p.department] || DEPARTMENTS.Comunitati;
                  return (
                    <tr key={p.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-zinc-100">{p.full_name}</div>
                        <div className="text-[11px] text-zinc-500">
                          {[p.phone, p.email].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={p.role}
                          onChange={(e) => handleRoleChange(p.id, e.target.value)}
                          className="rounded-lg border border-white/[0.07] bg-[#0F1014] px-2 py-1 text-[11px] text-zinc-200 focus:outline-none"
                        >
                          {HIERARCHICAL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300">
                          <span className={`h-2 w-2 rounded-full ${meta.dotBg}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-400">
                        {[p.location, p.age ? `${p.age} ani` : null]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </td>
                      <td className="max-w-[240px] truncate px-4 py-2.5 text-[11px] text-zinc-500">
                        {p.notes || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => copyPersonSummary(p)}
                          className="rounded-lg border border-white/[0.07] px-2.5 py-1 text-[11px] text-zinc-400 hover:text-white"
                        >
                          {copiedPersonId === p.id ? '✓ Copiat' : 'Summary'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {crmTab === 'resources' && (
        <div className="rounded-2xl border border-white/[0.06] bg-[#15171D] p-4 text-xs">
          {resources.length === 0 ? (
            <p className="py-6 text-center text-zinc-500">Nicio resursă importată.</p>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {resources.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="mr-2 rounded bg-white/[0.05] px-2 py-0.5 text-[10px] text-zinc-400">
                      {r.type}
                    </span>
                    <span className="font-medium text-zinc-200">{r.title}</span>
                  </div>
                  {r.url_or_ref && (
                    <span className="truncate font-mono text-[11px] text-zinc-400">
                      {r.url_or_ref}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {crmTab === 'events' && (
        <div className="rounded-2xl border border-white/[0.06] bg-[#15171D] p-4 text-xs">
          {events.length === 0 ? (
            <p className="py-6 text-center text-zinc-500">Niciun eveniment înregistrat.</p>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-zinc-200">{ev.name}</span>
                  <span className="text-zinc-500">
                    {ev.location || 'N/A'} · {ev.start_date || 'N/A'} ({ev.status})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {crmTab === 'partners' && (
        <div className="rounded-2xl border border-white/[0.06] bg-[#15171D] p-4 text-xs">
          {partners.length === 0 ? (
            <p className="py-6 text-center text-zinc-500">Niciun partener înregistrat.</p>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {partners.map((pt) => (
                <div key={pt.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-zinc-200">{pt.name}</span>
                  <span className="text-zinc-500">
                    {pt.contact_person || '-'} · {pt.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
