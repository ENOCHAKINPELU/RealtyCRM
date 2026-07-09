import { createClient } from '@/lib/supabase/server';
import { PipelineBoard } from '@/components/pipeline/PipelineBoard';
import { PIPELINE_STAGES, PIPELINE_STAGE_LABELS, type PipelineStage } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { TrendingUp, Award, DollarSign, BarChart2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';

export default async function PipelinePage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();
  const isExecutive = profile?.role === 'sales_executive';

  let query = supabase
    .from('opportunities')
    .select(`
      id, stage, value, notes, created_at, stage_updated_at,
      lead:leads(id, lead_id, full_name, phone_number, source, assigned_user_id),
      property:properties(id, name, location, price, status)
    `)
    .order('stage_updated_at', { ascending: false });

  if (isExecutive) {
    query = query.eq('assigned_user_id', user!.id);
  }

  const { data: opportunities } = await query;

  // Agents for pipeline filter (all active agents)
  const { data: agentsData } = await supabase
    .from('users')
    .select('id, name')
    .in('role', ['sales_executive', 'sales_manager'])
    .eq('status', 'active')
    .order('name');
  const agents = agentsData ?? [];

  // Also pull all opportunities (not filtered by exec) for global conversion stats
  const { data: allOpps } = await supabase
    .from('opportunities')
    .select('id, stage, value');

  // Group by stage
  const grouped: Record<PipelineStage, typeof opportunities> = {} as any;
  PIPELINE_STAGES.forEach(stage => { grouped[stage] = []; });
  opportunities?.forEach(opp => {
    if (grouped[opp.stage as PipelineStage]) {
      grouped[opp.stage as PipelineStage]!.push(opp);
    }
  });

  // Stage value totals
  const stageTotals: Record<PipelineStage, number> = {} as any;
  PIPELINE_STAGES.forEach(stage => {
    stageTotals[stage] = grouped[stage]?.reduce((sum, o) => sum + (o.value || 0), 0) ?? 0;
  });

  // Conversion stats
  const closedWon = allOpps?.filter(o => o.stage === 'closed_won') ?? [];
  const closedLost = allOpps?.filter(o => o.stage === 'closed_lost') ?? [];
  const totalClosed = closedWon.length + closedLost.length;
  const winRate = totalClosed > 0 ? Math.round((closedWon.length / totalClosed) * 100) : 0;
  const closedRevenue = closedWon.reduce((sum, o) => sum + (o.value || 0), 0);
  const avgDealSize = closedWon.length > 0 ? closedRevenue / closedWon.length : 0;
  const pipelineValue = Object.entries(stageTotals)
    .filter(([stage]) => !['closed_won', 'closed_lost'].includes(stage))
    .reduce((sum, [, v]) => sum + v, 0);

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold text-gray-900">Sales Pipeline</h1>
        <p className="text-sm text-gray-500">
          {opportunities?.length ?? 0} active opportunities ·{' '}
          {formatCurrency(pipelineValue)} total value
        </p>
      </div>

      {/* Conversion Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Card className="py-3 px-4">
          <div className="flex items-center gap-2 mb-1">
            <Award className="w-3.5 h-3.5 text-emerald-500" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Win Rate</p>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{winRate}%</p>
          <p className="text-xs text-gray-400 mt-0.5">{closedWon.length} won · {closedLost.length} lost</p>
        </Card>
        <Card className="py-3 px-4">
          <div className="flex items-center gap-2 mb-1">
            <DollarSign className="w-3.5 h-3.5 text-[#1E6FFF]" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Closed Revenue</p>
          </div>
          <p className="text-2xl font-extrabold text-emerald-600">{formatCurrency(closedRevenue)}</p>
          <p className="text-xs text-gray-400 mt-0.5">{closedWon.length} deals closed</p>
        </Card>
        <Card className="py-3 px-4">
          <div className="flex items-center gap-2 mb-1">
            <BarChart2 className="w-3.5 h-3.5 text-violet-500" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Avg Deal Size</p>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{avgDealSize > 0 ? formatCurrency(avgDealSize) : '—'}</p>
          <p className="text-xs text-gray-400 mt-0.5">Per won opportunity</p>
        </Card>
        <Card className="py-3 px-4">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Pipeline Value</p>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{formatCurrency(pipelineValue)}</p>
          <p className="text-xs text-gray-400 mt-0.5">Across {opportunities?.length ?? 0} open deals</p>
        </Card>
      </div>

      <RealtimeRefresher tables={['opportunities', 'leads']} />
      <PipelineBoard grouped={grouped} stageTotals={stageTotals} agents={agents} />
    </div>
  );
}
