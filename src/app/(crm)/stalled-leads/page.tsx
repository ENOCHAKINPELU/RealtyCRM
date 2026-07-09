import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatDate, getBudgetLabel, formatCurrency } from '@/lib/utils';
import { PIPELINE_STAGE_LABELS, type PipelineStage } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  searchParams: Promise<{ days?: string }>;
}

export default async function StalledLeadsPage({ searchParams }: PageProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();

  if (profile?.role === 'sales_executive') redirect('/dashboard');

  const params = await searchParams;
  const days = parseInt(params.days ?? '14');

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString();

  const { data: stalledOpps } = await supabase
    .from('opportunities')
    .select(`
      id, stage, value, stage_updated_at,
      lead:leads(id, lead_id, full_name, phone_number, status, budget_min, budget_max),
      assigned_user:users!opportunities_assigned_user_id_fkey(name)
    `)
    .not('stage', 'in', '(closed_won,closed_lost)')
    .lt('stage_updated_at', cutoffStr)
    .order('stage_updated_at', { ascending: true });

  const dayOptions = [7, 14, 21, 30];

  const activeStalled = stalledOpps?.filter(o => (o.lead as any)?.status === 'active') ?? [];

  const totalValue = activeStalled.reduce((sum, o) => sum + (o.value ?? 0), 0);

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <p className="text-xs font-bold tracking-widest text-[#1E6FFF] uppercase font-mono">Attention Required</p>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900">Stalled Leads</h1>
          <p className="text-sm text-gray-500 mt-1">
            {activeStalled.length} leads with no stage movement in {days}+ days · {formatCurrency(totalValue)} at risk
          </p>
        </div>

        {/* Days filter pills */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1 shadow-sm">
          {dayOptions.map(d => (
            <Link
              key={d}
              href={`/stalled-leads?days=${d}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                days === d ? 'bg-amber-500 text-white' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              {d}d+
            </Link>
          ))}
        </div>
      </div>

      {activeStalled.length === 0 ? (
        <div className="text-center py-20 bg-white border border-gray-200 rounded-xl shadow-sm">
          <AlertTriangle className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 font-semibold">No stalled leads!</p>
          <p className="text-sm text-gray-300 mt-1">All active deals have had recent activity.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-amber-50 border-b border-amber-100">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Lead</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Stage</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Last Moved</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Days Stalled</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Value</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Agent</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-amber-700 uppercase tracking-widest">Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {activeStalled.map(opp => {
                  const lead = opp.lead as any;
                  const daysStalled = Math.floor((Date.now() - new Date(opp.stage_updated_at).getTime()) / 86400000);
                  return (
                    <tr key={opp.id} className="hover:bg-amber-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <Link href={`/leads/${lead?.id}`} className="hover:underline">
                          <p className="font-semibold text-gray-900">{lead?.full_name}</p>
                          <p className="text-xs font-mono text-gray-400">{lead?.lead_id}</p>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="warning">{PIPELINE_STAGE_LABELS[opp.stage as PipelineStage]}</Badge>
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">{formatDate(opp.stage_updated_at)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg ${
                          daysStalled >= 30 ? 'bg-red-100 text-red-700'
                          : daysStalled >= 21 ? 'bg-orange-100 text-orange-700'
                          : 'bg-amber-100 text-amber-700'
                        }`}>
                          <AlertTriangle className="w-3 h-3" />
                          {daysStalled} days
                        </span>
                      </td>
                      <td className="px-4 py-3 text-emerald-600 font-semibold text-sm">
                        {opp.value ? formatCurrency(opp.value) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-sm">
                        {(opp.assigned_user as any)?.name || <span className="text-gray-300">Unassigned</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        {getBudgetLabel(lead?.budget_min, lead?.budget_max)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
