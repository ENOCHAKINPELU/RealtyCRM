'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDate, getBudgetLabel } from '@/lib/utils';
import { LEAD_SOURCE_LABELS, type LeadSource } from '@/lib/types';
import { Archive, ArchiveRestore, UserCheck, X, CheckSquare } from 'lucide-react';
import { LeadScoreBadge } from '@/components/leads/LeadScoreBadge';

interface Agent { id: string; name: string }

interface Lead {
  id: string;
  lead_id: string;
  full_name: string;
  phone_number: string;
  email_address?: string;
  budget_min?: number;
  budget_max?: number;
  source: string;
  status: string;
  score?: number;
  created_at: string;
  updated_at?: string;
  assigned_user?: { id: string; name: string } | null;
  opportunity?: { stage: string; value: number; stage_updated_at?: string } | null;
}

function getLeadAgeDays(lead: Lead): number {
  const lastActivity = lead.opportunity?.stage_updated_at ?? lead.updated_at ?? lead.created_at;
  return Math.floor((Date.now() - new Date(lastActivity).getTime()) / 86400000);
}

const stageColors: Record<string, string> = {
  new_lead: 'neutral', contacted: 'info', interested: 'default',
  inspection_scheduled: 'warning', inspection_completed: 'warning',
  negotiation: 'warning', payment_processing: 'success',
  closed_won: 'success', closed_lost: 'danger',
};

const stageLabels: Record<string, string> = {
  new_lead: 'New Lead', contacted: 'Contacted', interested: 'Interested',
  inspection_scheduled: 'Inspection Sched.', inspection_completed: 'Inspection Done',
  negotiation: 'Negotiation', payment_processing: 'Payment',
  closed_won: 'Closed Won', closed_lost: 'Closed Lost',
};

interface BulkLeadsTableProps {
  leads: Lead[];
  agents: Agent[];
  canManage: boolean;
}

export function BulkLeadsTable({ leads, agents, canManage }: BulkLeadsTableProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showReassign, setShowReassign] = useState(false);
  const [reassignTo, setReassignTo] = useState('');
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const allIds = leads.map(l => l.id);
  const allChecked = allIds.length > 0 && allIds.every(id => selected.has(id));
  const someChecked = selected.size > 0;

  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allChecked) {
      setSelected(new Set());
    } else {
      setSelected(new Set(allIds));
    }
  }

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  }

  async function runBulk(action: 'reassign' | 'archive' | 'restore', extra?: object) {
    const res = await fetch('/api/leads/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, leadIds: [...selected], ...extra }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast(`${action === 'reassign' ? 'Reassigned' : action === 'archive' ? 'Archived' : 'Restored'} ${data.affected} lead(s).`, true);
      setSelected(new Set());
      setShowReassign(false);
      startTransition(() => router.refresh());
    } else {
      showToast(data.error || 'Action failed', false);
    }
  }

  return (
    <div className="relative">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white transition-all ${toast.ok ? 'bg-emerald-600' : 'bg-red-600'}`}>
          {toast.msg}
        </div>
      )}

      {/* Bulk action toolbar */}
      {canManage && someChecked && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-[#0A1F3C] text-white rounded-2xl shadow-2xl px-5 py-3 border border-white/10">
          <div className="flex items-center gap-2 pr-3 border-r border-white/20">
            <CheckSquare className="w-4 h-4 text-[#1E6FFF]" />
            <span className="text-sm font-bold">{selected.size} selected</span>
          </div>

          {!showReassign ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<UserCheck className="w-4 h-4" />}
                className="text-white hover:bg-white/10"
                onClick={() => setShowReassign(true)}
                disabled={isPending}
              >
                Reassign
              </Button>
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<Archive className="w-4 h-4" />}
                className="text-amber-300 hover:bg-white/10"
                onClick={() => runBulk('archive')}
                disabled={isPending}
              >
                Archive
              </Button>
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<ArchiveRestore className="w-4 h-4" />}
                className="text-emerald-300 hover:bg-white/10"
                onClick={() => runBulk('restore')}
                disabled={isPending}
              >
                Restore
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <select
                value={reassignTo}
                onChange={e => setReassignTo(e.target.value)}
                className="bg-white/10 text-white text-sm rounded-lg px-3 py-1.5 border border-white/20 focus:outline-none min-w-[160px]"
              >
                <option value="">Select agent…</option>
                {agents.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={() => reassignTo && runBulk('reassign', { assignedUserId: reassignTo })}
                disabled={!reassignTo || isPending}
                className="bg-[#1E6FFF] hover:bg-[#1558CC]"
              >
                Confirm
              </Button>
              <button onClick={() => setShowReassign(false)} className="text-white/50 hover:text-white ml-1">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <button onClick={() => { setSelected(new Set()); setShowReassign(false); }}
            className="ml-1 text-white/40 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {canManage && (
                  <th className="px-4 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleAll}
                      className="rounded border-gray-300 text-[#1E6FFF] focus:ring-[#1E6FFF]"
                    />
                  </th>
                )}
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Lead</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Contact</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Source</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Budget</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Stage</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Score</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Assigned To</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {leads.length === 0 && (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="px-4 py-12 text-center text-sm text-gray-400">
                    No leads found. Create your first lead to get started.
                  </td>
                </tr>
              )}
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  className={`hover:bg-gray-50 transition-colors ${selected.has(lead.id) ? 'bg-blue-50/50' : ''}`}
                >
                  {canManage && (
                    <td className="px-4 py-3 w-8">
                      <input
                        type="checkbox"
                        checked={selected.has(lead.id)}
                        onChange={() => toggle(lead.id)}
                        className="rounded border-gray-300 text-[#1E6FFF] focus:ring-[#1E6FFF]"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <Link href={`/leads/${lead.id}`} className="hover:underline">
                      <p className="font-semibold text-gray-900">{lead.full_name}</p>
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-mono text-gray-400">{lead.lead_id}</p>
                        {lead.status === 'archived' && (
                          <span className="text-[10px] font-bold bg-gray-100 text-gray-500 rounded px-1 py-0.5">archived</span>
                        )}
                        {lead.status === 'active' && lead.opportunity && !['closed_won', 'closed_lost'].includes(lead.opportunity.stage) && (() => {
                          const age = getLeadAgeDays(lead);
                          if (age >= 14) return <span title={`No activity in ${age} days`} className="text-[10px] font-bold bg-amber-100 text-amber-700 rounded px-1 py-0.5">⚠ {age}d</span>;
                          return null;
                        })()}
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-700">{lead.phone_number}</p>
                    {lead.email_address && <p className="text-xs text-gray-400">{lead.email_address}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="neutral">{LEAD_SOURCE_LABELS[lead.source as LeadSource]}</Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs">
                    {getBudgetLabel(lead.budget_min, lead.budget_max)}
                  </td>
                  <td className="px-4 py-3">
                    {lead.opportunity ? (
                      <Badge variant={stageColors[lead.opportunity.stage] as any}>
                        {stageLabels[lead.opportunity.stage]}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">New Lead</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {typeof lead.score === 'number' ? (
                      <LeadScoreBadge leadId={lead.id} score={lead.score} showRefresh={false} />
                    ) : <span className="text-gray-300 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-sm">
                    {lead.assigned_user?.name || <span className="text-gray-300">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(lead.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
