import { createClient } from '@/lib/supabase/server';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  Users, TrendingUp, DollarSign, Megaphone,
  ArrowUpRight, AlertCircle, CalendarCheck, Target, Download, Calendar,
} from 'lucide-react';
import Link from 'next/link';
import { LEAD_SOURCE_LABELS, type PipelineStage, type LeadSource } from '@/lib/types';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';

type DateRange = '7d' | '30d' | '90d' | 'month' | 'last_month' | 'all';

const rangeLabels: Record<DateRange, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  'month': 'This month',
  'last_month': 'Last month',
  'all': 'All time',
};

function getRangeStart(range: DateRange): string | null {
  const now = new Date();
  switch (range) {
    case '7d': return new Date(now.getTime() - 7 * 86400000).toISOString();
    case '30d': return new Date(now.getTime() - 30 * 86400000).toISOString();
    case '90d': return new Date(now.getTime() - 90 * 86400000).toISOString();
    case 'month': return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    case 'last_month': return new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
    case 'all': return null;
  }
}

function getRangeEnd(range: DateRange): string | null {
  if (range === 'last_month') {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  }
  return null;
}

async function refreshOverdueActivities(supabase: Awaited<ReturnType<typeof createClient>>) {
  try {
    const today = new Date().toISOString().split('T')[0];
    const { data: nowOverdue } = await supabase
      .from('activities')
      .select('id, type, assigned_user_id, lead:leads(id, full_name)')
      .eq('status', 'pending')
      .lt('due_date', today);

    if (nowOverdue && nowOverdue.length > 0) {
      await supabase
        .from('activities')
        .update({ status: 'overdue' })
        .in('id', nowOverdue.map(a => a.id));

      const overdueNotifs = nowOverdue
        .filter(a => a.assigned_user_id)
        .map((a: any) => ({
          user_id: a.assigned_user_id,
          event_type: 'follow_up_overdue',
          title: 'Overdue follow-up',
          message: `${(a.type as string).replace(/_/g, ' ')} with ${a.lead?.full_name} is now overdue.`,
          lead_id: a.lead?.id ?? null,
        }));

      if (overdueNotifs.length > 0) {
        await supabase.from('notifications').insert(overdueNotifs);
      }
    }
  } catch {
    // Ignore refresh failures so the dashboard can render quickly.
  }
}

async function getDashboardData(range: DateRange) {
  const supabase = await createClient();
  const rangeStart = getRangeStart(range);
  const rangeEnd = getRangeEnd(range);
  const today = new Date().toISOString().split('T')[0];

  void refreshOverdueActivities(supabase);

  // Base lead queries with optional date filter
  function applyRange(q: any) {
    if (rangeStart) q = q.gte('created_at', rangeStart);
    if (rangeEnd) q = q.lt('created_at', rangeEnd);
    return q;
  }
  function applyOppRange(q: any) {
    if (rangeStart) q = q.gte('stage_updated_at', rangeStart);
    if (rangeEnd) q = q.lt('stage_updated_at', rangeEnd);
    return q;
  }

  const [
    { count: totalLeads },
    { count: newLeads },
    { count: activeLeads },
    { count: lostLeads },
    { count: openOpportunities },
    { count: inspections },
    { count: negotiations },
    { count: closedSales },
    { data: pipelineData },
    { data: recentLeads },
    { data: overdueActivities },
    { data: leadsBySource },
    { data: upcomingInspections },
  ] = await Promise.all([
    applyRange(supabase.from('leads').select('id', { count: 'exact', head: true })),
    supabase.from('leads').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString()),
    supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    applyOppRange(supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('stage', 'closed_lost')),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).not('stage', 'in', '(closed_won,closed_lost)'),
    applyRange(supabase.from('inspections').select('id', { count: 'exact', head: true })),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('stage', 'negotiation'),
    applyOppRange(supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('stage', 'closed_won')),
    supabase.from('opportunities').select('value, stage'),
    supabase.from('leads').select('id, lead_id, full_name, source, created_at, assigned_user:users!leads_assigned_user_id_fkey(name)').order('created_at', { ascending: false }).limit(6),
    supabase.from('activities').select('id, type, due_date, lead:leads(full_name)').eq('status', 'overdue').order('due_date').limit(5),
    applyRange(supabase.from('leads').select('source')),
    supabase.from('inspections').select('id, scheduled_date, scheduled_time, status, lead:leads(id, full_name), property:properties(name), agent:users!inspections_agent_id_fkey(name)').eq('status', 'scheduled').gte('scheduled_date', today).order('scheduled_date').order('scheduled_time').limit(5),
  ]);

  const pipelineValue = pipelineData
    ?.filter(o => !['closed_won', 'closed_lost'].includes(o.stage))
    .reduce((sum, o) => sum + (o.value || 0), 0) ?? 0;

  const forecastRevenue = pipelineData
    ?.filter(o => ['negotiation', 'payment_processing'].includes(o.stage))
    .reduce((sum, o) => sum + (o.value || 0), 0) ?? 0;

  const closedRevenue = pipelineData
    ?.filter(o => o.stage === 'closed_won')
    .reduce((sum, o) => sum + (o.value || 0), 0) ?? 0;

  const avgDealSize = closedSales && closedSales > 0
    ? closedRevenue / closedSales
    : 0;

  const closedWonCount = pipelineData?.filter(o => o.stage === 'closed_won').length ?? 0;
  const closedLostCount = pipelineData?.filter(o => o.stage === 'closed_lost').length ?? 0;
  const totalClosed = closedWonCount + closedLostCount;
  const winRate = totalClosed > 0 ? Math.round((closedWonCount / totalClosed) * 100) : 0;

  const sourceMap: Record<string, number> = {};
  leadsBySource?.forEach((l: any) => {
    sourceMap[l.source] = (sourceMap[l.source] || 0) + 1;
  });
  const bySource = Object.entries(sourceMap)
    .map(([source, count]) => ({ source: source as LeadSource, count }))
    .sort((a, b) => b.count - a.count);

  return {
    leads: { total: totalLeads ?? 0, new: newLeads ?? 0, active: activeLeads ?? 0, lost: lostLeads ?? 0 },
    sales: { opportunities: openOpportunities ?? 0, inspections: inspections ?? 0, negotiations: negotiations ?? 0, closedSales: closedSales ?? 0 },
    revenue: { pipeline: pipelineValue, forecast: forecastRevenue, closed: closedRevenue, avgDeal: avgDealSize, winRate },
    recentLeads: recentLeads ?? [],
    overdueActivities: overdueActivities ?? [],
    upcomingInspections: upcomingInspections ?? [],
    bySource,
    totalLeadsForSource: totalLeads ?? 0,
  };
}

function MetricCard({
  title, value, subtitle, icon: Icon, color, href,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  color: string;
  href?: string;
}) {
  const inner = (
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <p className="text-2xl font-extrabold text-gray-900 mt-1">{value}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href}>
        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          {inner}
          <div className="flex items-center gap-1 mt-3 text-xs text-blue-600 font-semibold">
            View all <ArrowUpRight className="w-3 h-3" />
          </div>
        </Card>
      </Link>
    );
  }
  return <Card>{inner}</Card>;
}

interface PageProps {
  searchParams: Promise<{ range?: string }>;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const range = (params.range as DateRange) || 'all';
  const validRange = Object.keys(rangeLabels).includes(range) ? range : 'all';

  const data = await getDashboardData(validRange);

  return (
    <div className="p-6 space-y-6">
      <RealtimeRefresher tables={['leads', 'activities', 'inspections', 'opportunities']} />
      {/* Page header + date range filter */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Overview</h1>
          <p className="text-sm text-gray-500 mt-1">Real-time account-wide metrics.</p>
        </div>

        {/* Date range pill selector */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1 shadow-sm">
          <Calendar className="w-3.5 h-3.5 text-gray-400 ml-2" />
          {(Object.entries(rangeLabels) as [DateRange, string][]).map(([key, label]) => (
            <Link
              key={key}
              href={`/dashboard?range=${key}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                validRange === key
                  ? 'bg-[#1E6FFF] text-white'
                  : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      {/* ── Leads Panel ─────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Users className="w-4 h-4 text-[#1E6FFF]" />
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Leads Panel</h2>
          {validRange !== 'all' && (
            <span className="text-xs text-gray-400">· {rangeLabels[validRange]}</span>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard title="Total Leads" value={data.leads.total} icon={Users} color="bg-[#1E6FFF]" href="/leads" />
          <MetricCard title="New (7 days)" value={data.leads.new} subtitle="New this week" icon={TrendingUp} color="bg-emerald-500" />
          <MetricCard title="Active Leads" value={data.leads.active} icon={Target} color="bg-violet-500" />
          <MetricCard title="Lost Leads" value={data.leads.lost} icon={AlertCircle} color="bg-red-500" />
        </div>
      </section>

      {/* ── Sales Panel ─────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-[#1E6FFF]" />
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Sales Panel</h2>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard title="Open Opportunities" value={data.sales.opportunities} icon={TrendingUp} color="bg-[#0A1F3C]" href="/pipeline" />
          <MetricCard title="Inspections" value={data.sales.inspections} icon={CalendarCheck} color="bg-cyan-500" href="/inspections" />
          <MetricCard title="In Negotiation" value={data.sales.negotiations} icon={Target} color="bg-amber-500" />
          <MetricCard title="Closed Sales" value={data.sales.closedSales} icon={TrendingUp} color="bg-emerald-600" />
        </div>
      </section>

      {/* ── Revenue Panel ────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#1E6FFF]" />
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Revenue Panel</h2>
          </div>
          <div className="flex items-center gap-2">
            <a href="/api/export/leads"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#1E6FFF] transition-colors border border-gray-200 rounded-lg px-3 py-1.5">
              <Download className="w-3.5 h-3.5" /> Leads CSV
            </a>
            <a href="/api/export/revenue"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#1E6FFF] transition-colors border border-gray-200 rounded-lg px-3 py-1.5">
              <Download className="w-3.5 h-3.5" /> Revenue CSV
            </a>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="lg:col-span-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Pipeline Value</p>
            <p className="text-3xl font-extrabold text-gray-900 mt-2">{formatCurrency(data.revenue.pipeline)}</p>
            <p className="text-xs text-gray-400 mt-1">Sum of all open opportunity values</p>
          </Card>
          <Card className="lg:col-span-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Forecast Revenue</p>
            <p className="text-3xl font-extrabold text-[#1E6FFF] mt-2">{formatCurrency(data.revenue.forecast)}</p>
            <p className="text-xs text-gray-400 mt-1">Negotiation + Payment Processing</p>
          </Card>
          <Card>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Closed Revenue</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-2">{formatCurrency(data.revenue.closed)}</p>
            <div className="mt-3 pt-3 border-t border-gray-100 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Win rate</span>
                <span className="font-bold text-gray-900">{data.revenue.winRate}%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Avg deal</span>
                <span className="font-bold text-gray-900">{data.revenue.avgDeal > 0 ? formatCurrency(data.revenue.avgDeal) : '—'}</span>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* ── Bottom row ───────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Marketing Panel */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#1E6FFF]" />
              <CardTitle>Leads by Source</CardTitle>
            </div>
          </CardHeader>
          <div className="space-y-2">
            {data.bySource.length === 0 && (
              <p className="text-sm text-gray-400">No lead source data yet.</p>
            )}
            {data.bySource.map(({ source, count }) => (
              <div key={source} className="flex items-center justify-between">
                <span className="text-sm text-gray-700 truncate max-w-[120px]">{LEAD_SOURCE_LABELS[source]}</span>
                <div className="flex items-center gap-2">
                  <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1E6FFF] rounded-full"
                      style={{ width: `${data.totalLeadsForSource > 0 ? Math.min((count / data.totalLeadsForSource) * 100, 100) : 0}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-gray-900 w-6 text-right">{count}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Recent Leads */}
        <Card className="lg:col-span-1" padding={false}>
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <CardTitle>Recent Leads</CardTitle>
            <Link href="/leads" className="text-xs text-[#1E6FFF] font-semibold hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {data.recentLeads.length === 0 && (
              <p className="px-6 py-6 text-sm text-gray-400">No leads yet.</p>
            )}
            {data.recentLeads.map((lead: any) => (
              <Link
                key={lead.id}
                href={`/leads/${lead.id}`}
                className="flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-gray-900">{lead.full_name}</p>
                  <p className="text-xs text-gray-400">{LEAD_SOURCE_LABELS[lead.source as LeadSource]}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-mono text-gray-400">{lead.lead_id}</p>
                  <p className="text-xs text-gray-400">{formatDate(lead.created_at)}</p>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Overdue Activities */}
        <Card className="lg:col-span-1" padding={false}>
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <CardTitle>Overdue Follow-Ups</CardTitle>
            </div>
            <Link href="/follow-ups" className="text-xs text-[#1E6FFF] font-semibold hover:underline">View all</Link>
          </div>
          {data.overdueActivities.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm text-gray-400">No overdue activities.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.overdueActivities.map((activity: any) => (
                <div key={activity.id} className="px-6 py-3">
                  <p className="text-sm font-semibold text-gray-900">{activity.lead?.full_name}</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <Badge variant="danger">{activity.type.replace(/_/g, ' ')}</Badge>
                    <span className="text-xs text-gray-400">{formatDate(activity.due_date)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ── Upcoming Inspections ─────────────────────────── */}
      {data.upcomingInspections.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-cyan-500" />
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Upcoming Inspections</h2>
            </div>
            <Link href="/inspections" className="text-xs text-[#1E6FFF] font-semibold hover:underline">View all</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {data.upcomingInspections.map((insp: any) => (
              <Card key={insp.id} className="hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-2">
                  <div className="p-2 rounded-lg bg-cyan-100 text-cyan-600">
                    <CalendarCheck className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-mono text-gray-400">
                    {insp.scheduled_time?.substring(0, 5) ?? ''}
                  </span>
                </div>
                <Link href={`/leads/${insp.lead?.id}`} className="hover:underline">
                  <p className="text-sm font-bold text-gray-900 leading-tight">{insp.lead?.full_name}</p>
                </Link>
                <p className="text-xs text-gray-500 mt-0.5 truncate">{insp.property?.name}</p>
                <p className="text-xs text-gray-400 mt-1">{insp.agent?.name}</p>
                <p className="text-xs font-semibold text-cyan-600 mt-1">{formatDate(insp.scheduled_date)}</p>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
