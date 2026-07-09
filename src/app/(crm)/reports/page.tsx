import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatCurrency } from '@/lib/utils';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { PIPELINE_STAGE_LABELS, LEAD_SOURCE_LABELS, type PipelineStage, type LeadSource } from '@/lib/types';
import { BarChart2, Users, TrendingUp, Megaphone, Award } from 'lucide-react';

function getLastNMonths(n: number): { label: string; key: string }[] {
  const result = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    result.push({
      label: d.toLocaleString('default', { month: 'short', year: '2-digit' }),
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    });
  }
  return result;
}

export default async function ReportsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();

  if (profile?.role === 'sales_executive') redirect('/dashboard');

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  sixMonthsAgo.setDate(1);

  const [
    { data: agents },
    { data: allLeads },
    { data: allActivities },
    { data: allInspections },
    { data: recentLeads },
    { data: recentOpps },
  ] = await Promise.all([
    supabase.from('users').select('id, name, email, role').eq('status', 'active').order('name'),
    supabase.from('leads').select('id, assigned_user_id, status, source, created_at, opportunity:opportunities(stage, value)'),
    supabase.from('activities').select('id, assigned_user_id, status'),
    supabase.from('inspections').select('id, agent_id, status'),
    supabase.from('leads').select('created_at').gte('created_at', sixMonthsAgo.toISOString()),
    supabase.from('opportunities').select('stage, value, stage_updated_at').eq('stage', 'closed_won').gte('stage_updated_at', sixMonthsAgo.toISOString()),
  ]);

  // Agent stats
  const agentStats = (agents ?? []).map(agent => {
    const agentLeads = (allLeads ?? []).filter(l => l.assigned_user_id === agent.id);
    const opportunities = agentLeads.map((l: any) => l.opportunity).filter(Boolean);
    const closedWon = opportunities.filter((o: any) => o.stage === 'closed_won');
    const closedLost = opportunities.filter((o: any) => o.stage === 'closed_lost');
    const totalValue = closedWon.reduce((s: number, o: any) => s + (o.value ?? 0), 0);
    const pipelineValue = opportunities
      .filter((o: any) => !['closed_won', 'closed_lost'].includes(o.stage))
      .reduce((s: number, o: any) => s + (o.value ?? 0), 0);
    const completedActivities = (allActivities ?? []).filter(
      a => a.assigned_user_id === agent.id && a.status === 'completed'
    ).length;
    const agentInspections = (allInspections ?? []).filter(i => i.agent_id === agent.id).length;

    return {
      agent,
      totalLeads: agentLeads.length,
      activeLeads: agentLeads.filter(l => l.status === 'active').length,
      closedWon: closedWon.length,
      closedLost: closedLost.length,
      conversionRate: agentLeads.length > 0 ? Math.round((closedWon.length / agentLeads.length) * 100) : 0,
      totalValue,
      pipelineValue,
      completedActivities,
      inspections: agentInspections,
    };
  }).sort((a, b) => b.totalValue - a.totalValue);

  // Pipeline funnel
  const stageCounts: Record<string, number> = {};
  const stageValues: Record<string, number> = {};
  (allLeads ?? []).forEach((l: any) => {
    const opp = l.opportunity;
    if (opp) {
      stageCounts[opp.stage] = (stageCounts[opp.stage] ?? 0) + 1;
      stageValues[opp.stage] = (stageValues[opp.stage] ?? 0) + (opp.value ?? 0);
    }
  });
  const totalLeadsForFunnel = (allLeads ?? []).length;

  // Monthly lead trend (last 6 months)
  const months = getLastNMonths(6);
  const leadsByMonth: Record<string, number> = {};
  months.forEach(m => { leadsByMonth[m.key] = 0; });
  (recentLeads ?? []).forEach((l: any) => {
    const key = l.created_at.substring(0, 7);
    if (leadsByMonth[key] !== undefined) leadsByMonth[key]++;
  });
  const maxLeadsInMonth = Math.max(...Object.values(leadsByMonth), 1);

  // Monthly revenue trend (closed won by stage_updated_at)
  const revenueByMonth: Record<string, number> = {};
  months.forEach(m => { revenueByMonth[m.key] = 0; });
  (recentOpps ?? []).forEach((o: any) => {
    const key = o.stage_updated_at.substring(0, 7);
    if (revenueByMonth[key] !== undefined) revenueByMonth[key] += (o.value ?? 0);
  });
  const maxRevenue = Math.max(...Object.values(revenueByMonth), 1);

  // Source conversion
  const sourceMap: Record<string, { total: number; won: number }> = {};
  (allLeads ?? []).forEach((l: any) => {
    if (!sourceMap[l.source]) sourceMap[l.source] = { total: 0, won: 0 };
    sourceMap[l.source].total++;
    if (l.opportunity?.stage === 'closed_won') sourceMap[l.source].won++;
  });
  const sourceStats = Object.entries(sourceMap)
    .map(([source, s]) => ({
      source: source as LeadSource,
      total: s.total,
      won: s.won,
      rate: s.total > 0 ? Math.round((s.won / s.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
  const maxSourceTotal = Math.max(...sourceStats.map(s => s.total), 1);

  return (
    <div className="p-6 max-w-6xl space-y-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-[#1E6FFF] uppercase font-mono mb-1">Analytics</p>
        <h1 className="text-2xl font-extrabold text-gray-900">Reports & Performance</h1>
        <p className="text-sm text-gray-500 mt-1">Managers and administrators view.</p>
      </div>

      {/* Monthly Trends */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <BarChart2 className="w-4 h-4 text-[#1E6FFF]" />
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Monthly Trends</h2>
          <span className="text-xs text-gray-400">· Last 6 months</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Leads per month */}
          <Card>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">New Leads / Month</p>
            <div className="flex items-end gap-2 h-24">
              {months.map(m => {
                const count = leadsByMonth[m.key] ?? 0;
                const height = maxLeadsInMonth > 0 ? (count / maxLeadsInMonth) * 100 : 0;
                return (
                  <div key={m.key} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-xs font-bold text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity">{count}</span>
                    <div className="w-full bg-gray-100 rounded-t-lg overflow-hidden relative" style={{ height: '72px' }}>
                      <div
                        className="absolute bottom-0 w-full bg-[#1E6FFF] rounded-t-lg transition-all"
                        style={{ height: `${Math.max(height, count > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-gray-400 font-mono">{m.label}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Revenue per month */}
          <Card>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">Closed Revenue / Month</p>
            <div className="flex items-end gap-2 h-24">
              {months.map(m => {
                const rev = revenueByMonth[m.key] ?? 0;
                const height = maxRevenue > 0 ? (rev / maxRevenue) * 100 : 0;
                return (
                  <div key={m.key} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-[10px] font-bold text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      {rev > 0 ? formatCurrency(rev) : '0'}
                    </span>
                    <div className="w-full bg-gray-100 rounded-t-lg overflow-hidden relative" style={{ height: '72px' }}>
                      <div
                        className="absolute bottom-0 w-full bg-emerald-500 rounded-t-lg transition-all"
                        style={{ height: `${Math.max(height, rev > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-gray-400 font-mono">{m.label}</p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </section>

      {/* Agent Performance Table */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-4 h-4 text-[#1E6FFF]" />
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Agent Performance</h2>
          <span className="text-xs text-gray-400">· Sorted by revenue</span>
        </div>
        <Card padding={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">#</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Agent</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Leads</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Active</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Won</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Lost</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Conv. %</th>
                  <th className="text-right px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Revenue</th>
                  <th className="text-right px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Pipeline</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Activities</th>
                  <th className="text-center px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Inspections</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {agentStats.map((stat, index) => (
                  <tr key={stat.agent.id} className={`hover:bg-gray-50 transition-colors ${index === 0 && stat.totalValue > 0 ? 'bg-amber-50/50' : ''}`}>
                    <td className="px-4 py-3 text-xs font-mono text-gray-400">
                      {index === 0 && stat.totalValue > 0 ? '🏆' : index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar name={stat.agent.name} size="xs" />
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{stat.agent.name}</p>
                          <p className="text-xs text-gray-400">{stat.agent.role.replace(/_/g, ' ')}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-gray-900">{stat.totalLeads}</td>
                    <td className="px-4 py-3 text-center text-gray-600">{stat.activeLeads}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-bold text-emerald-600">{stat.closedWon}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-bold text-red-500">{stat.closedLost}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#1E6FFF] rounded-full" style={{ width: `${stat.conversionRate}%` }} />
                        </div>
                        <span className="text-xs font-bold text-gray-700">{stat.conversionRate}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-600 text-xs">
                      {stat.totalValue > 0 ? formatCurrency(stat.totalValue) : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#1E6FFF] text-xs">
                      {stat.pipelineValue > 0 ? formatCurrency(stat.pipelineValue) : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-700">{stat.completedActivities}</td>
                    <td className="px-4 py-3 text-center text-gray-700">{stat.inspections}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Bottom row: Pipeline Funnel + Source Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline Funnel */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-[#1E6FFF]" />
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Pipeline Funnel</h2>
          </div>
          <Card>
            <div className="space-y-3">
              {Object.entries(PIPELINE_STAGE_LABELS).map(([stage, label]) => {
                const count = stageCounts[stage] ?? 0;
                const value = stageValues[stage] ?? 0;
                const pct = totalLeadsForFunnel > 0 ? (count / totalLeadsForFunnel) * 100 : 0;
                return (
                  <div key={stage} className="flex items-center gap-3">
                    <div className="w-32 shrink-0">
                      <p className="text-xs font-semibold text-gray-700 truncate">{label}</p>
                    </div>
                    <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          stage === 'closed_won' ? 'bg-emerald-500'
                          : stage === 'closed_lost' ? 'bg-red-400'
                          : stage === 'negotiation' || stage === 'payment_processing' ? 'bg-amber-400'
                          : 'bg-[#1E6FFF]'
                        }`}
                        style={{ width: `${Math.max(pct, count > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                    <div className="w-20 shrink-0 text-right">
                      <span className="text-sm font-bold text-gray-900">{count}</span>
                      {value > 0 && <p className="text-[10px] text-gray-400">{formatCurrency(value)}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </section>

        {/* Source Breakdown */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="w-4 h-4 text-[#1E6FFF]" />
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Source Breakdown</h2>
          </div>
          <Card>
            {sourceStats.length === 0 ? (
              <p className="text-sm text-gray-400">No source data yet.</p>
            ) : (
              <div className="space-y-3">
                {sourceStats.map(s => (
                  <div key={s.source} className="flex items-center gap-3">
                    <div className="w-28 shrink-0">
                      <p className="text-xs font-semibold text-gray-700 truncate">{LEAD_SOURCE_LABELS[s.source]}</p>
                    </div>
                    <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-violet-500 rounded-full"
                        style={{ width: `${(s.total / maxSourceTotal) * 100}%` }}
                      />
                    </div>
                    <div className="w-24 shrink-0 text-right flex items-center justify-end gap-2">
                      <span className="text-sm font-bold text-gray-900">{s.total}</span>
                      <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${
                        s.rate >= 20 ? 'bg-emerald-100 text-emerald-700'
                        : s.rate >= 10 ? 'bg-amber-100 text-amber-700'
                        : 'bg-gray-100 text-gray-500'
                      }`}>
                        {s.rate}%
                      </span>
                    </div>
                  </div>
                ))}
                <p className="text-[10px] text-gray-400 mt-2">% = conversion rate (leads → closed won)</p>
              </div>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
