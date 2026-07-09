import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { LEAD_SOURCE_LABELS } from '@/lib/types';
import { Search, Filter } from 'lucide-react';
import { NewLeadButton } from '@/components/leads/NewLeadButton';
import { ImportLeadsButton } from '@/components/leads/ImportLeadsButton';
import { BulkLeadsTable } from '@/components/leads/BulkLeadsTable';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';

interface SearchParams {
  search?: string;
  source?: string;
  status?: string;
  page?: string;
}

async function getLeads(params: SearchParams) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { leads: [], total: 0 };

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  const isExecutive = profile?.role === 'sales_executive';

  const page = parseInt(params.page || '1');
  const pageSize = 20;
  const from = (page - 1) * pageSize;

  let query = supabase
    .from('leads')
    .select(`
      id, lead_id, full_name, phone_number, email_address, preferred_location,
      budget_min, budget_max, property_type, source, status, score, created_at, updated_at,
      assigned_user:users!leads_assigned_user_id_fkey(id, name),
      opportunity:opportunities(stage, value, stage_updated_at)
    `, { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (isExecutive) query = query.eq('assigned_user_id', user.id);
  if (params.search) {
    const q = params.search.replace(/'/g, "''");
    query = query.or(`full_name.ilike.%${q}%,phone_number.ilike.%${q}%,preferred_location.ilike.%${q}%`);
  }
  if (params.source && params.source !== 'all') query = query.eq('source', params.source);
  if (params.status && params.status !== 'all') query = query.eq('status', params.status);

  const { data, count } = await query;
  return { leads: data ?? [], total: count ?? 0 };
}

const PAGE_SIZE = 20;

export default async function LeadsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const [{ leads, total }, supabase] = await Promise.all([getLeads(params), createClient()]);
  const { data: { user: authUser } } = await supabase.auth.getUser();
  const { data: authProfile } = await supabase.from('users').select('role').eq('id', authUser!.id).single();
  const canImport = ['administrator', 'sales_manager'].includes(authProfile?.role ?? '');
  const canManage = ['administrator', 'sales_manager'].includes(authProfile?.role ?? '');

  const { data: agentsData } = canManage
    ? await supabase.from('users').select('id, name').eq('role', 'sales_executive').eq('status', 'active').order('name')
    : { data: [] };
  const agents = agentsData ?? [];
  const page = parseInt(params.page || '1');
  const totalPages = Math.ceil(total / PAGE_SIZE);

  function pageUrl(p: number) {
    const qs = new URLSearchParams({
      ...(params.search ? { search: params.search } : {}),
      ...(params.source ? { source: params.source } : {}),
      ...(params.status ? { status: params.status } : {}),
      page: String(p),
    });
    return `/leads?${qs}`;
  }

  const stageColors: Record<string, string> = {
    new_lead: 'neutral',
    contacted: 'info',
    interested: 'default',
    inspection_scheduled: 'warning',
    inspection_completed: 'warning',
    negotiation: 'warning',
    payment_processing: 'success',
    closed_won: 'success',
    closed_lost: 'danger',
  };

  const stageLabels: Record<string, string> = {
    new_lead: 'New Lead',
    contacted: 'Contacted',
    interested: 'Interested',
    inspection_scheduled: 'Inspection Sched.',
    inspection_completed: 'Inspection Done',
    negotiation: 'Negotiation',
    payment_processing: 'Payment',
    closed_won: 'Closed Won',
    closed_lost: 'Closed Lost',
  };

  return (
    <div className="p-6">
      <RealtimeRefresher tables={['leads', 'opportunities']} />
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Leads</h1>
          <p className="text-sm text-gray-500">{total.toLocaleString()} total leads</p>
        </div>
        <div className="flex gap-2">
          {canImport && <ImportLeadsButton />}
          <NewLeadButton />
        </div>
      </div>

      {/* Filters */}
      <form className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            name="search"
            defaultValue={params.search}
            placeholder="Search by name, phone, location…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select name="source" defaultValue={params.source || 'all'}
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none">
          <option value="all">All Sources</option>
          {Object.entries(LEAD_SOURCE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select name="status" defaultValue={params.status || 'all'}
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none">
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
        <Button type="submit" variant="outline" size="sm" leftIcon={<Filter className="w-4 h-4" />}>
          Filter
        </Button>
      </form>

      {/* Table with optional bulk select */}
      <BulkLeadsTable leads={leads as any} agents={agents} canManage={canManage} />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-3">
          <div className="flex items-center justify-between px-4 py-3 bg-white border border-gray-200 rounded-xl shadow-sm">
            <p className="text-xs text-gray-500">
              Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()} leads
            </p>
            <div className="flex items-center gap-1">
              {page > 1 && (
                <Link href={pageUrl(page - 1)}
                  className="px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  ← Prev
                </Link>
              )}
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                const p = i + 1;
                return (
                  <Link key={p} href={pageUrl(p)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      p === page ? 'bg-[#1E6FFF] text-white' : 'border border-gray-200 hover:bg-gray-50'
                    }`}>
                    {p}
                  </Link>
                );
              })}
              {page < totalPages && (
                <Link href={pageUrl(page + 1)}
                  className="px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  Next →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
