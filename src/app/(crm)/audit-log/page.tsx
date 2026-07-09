import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatDateTime } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { AutoSubmitSelect } from '@/components/ui/AutoSubmitSelect';

const actionConfig: Record<string, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  create_lead: { label: 'Create Lead', variant: 'success' },
  update_lead: { label: 'Update Lead', variant: 'info' },
  reassign_lead: { label: 'Reassign Lead', variant: 'warning' },
  update_opportunity: { label: 'Update Opportunity', variant: 'info' },
  move_stage: { label: 'Move Stage', variant: 'warning' },
  create_property: { label: 'Create Property', variant: 'success' },
  update_property: { label: 'Update Property', variant: 'info' },
  create_inspection: { label: 'Schedule Inspection', variant: 'success' },
  update_inspection: { label: 'Update Inspection', variant: 'info' },
  create_activity: { label: 'Log Activity', variant: 'neutral' },
  complete_activity: { label: 'Complete Activity', variant: 'success' },
  invite_user: { label: 'Invite User', variant: 'success' },
};

interface PageProps {
  searchParams: Promise<{ q?: string; action?: string; page?: string }>;
}

const PAGE_SIZE = 50;

export default async function AuditLogPage({ searchParams }: PageProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();

  if (profile?.role !== 'administrator') redirect('/dashboard');

  const params = await searchParams;
  const q = params.q ?? '';
  const actionFilter = params.action ?? '';
  const page = Number(params.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from('audit_logs')
    .select(`
      *,
      actor:users!audit_logs_user_id_fkey(name, email)
    `, { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (actionFilter) query = query.eq('action', actionFilter);

  const { data: logs, count } = await query;
  const totalPages = Math.ceil((count ?? 0) / PAGE_SIZE);

  const uniqueActions = Array.from(new Set(Object.keys(actionConfig)));

  return (
    <div className="p-6 max-w-6xl">
      <div className="mb-6">
        <p className="text-xs font-bold tracking-widest text-[#1E6FFF] uppercase font-mono mb-1">Admin</p>
        <h1 className="text-2xl font-extrabold text-gray-900">Audit Log</h1>
        <p className="text-sm text-gray-500 mt-1">Complete record of all system actions</p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-6 flex flex-wrap gap-3 items-center">
        <form method="GET" className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by user or entity ID…"
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {actionFilter && <input type="hidden" name="action" value={actionFilter} />}
        </form>

        <form method="GET">
          {q && <input type="hidden" name="q" value={q} />}
          <AutoSubmitSelect name="action" defaultValue={actionFilter}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">All Actions</option>
            {uniqueActions.map(a => (
              <option key={a} value={a}>{actionConfig[a]?.label ?? a}</option>
            ))}
          </AutoSubmitSelect>
        </form>

        {(q || actionFilter) && (
          <Link href="/audit-log" className="text-sm text-gray-500 hover:text-red-600 transition-colors">
            Clear filters
          </Link>
        )}

        <span className="text-xs text-gray-400 ml-auto">{count ?? 0} entries</span>
      </div>

      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Timestamp</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Actor</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Action</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Entity</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(!logs || logs.length === 0) && (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-gray-400">No audit log entries found.</td>
                </tr>
              )}
              {logs?.map((log: any) => (
                <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="text-xs font-mono text-gray-500 whitespace-nowrap">{formatDateTime(log.created_at)}</span>
                  </td>
                  <td className="px-4 py-3">
                    {log.actor ? (
                      <div className="flex items-center gap-2">
                        <Avatar name={log.actor.name} size="xs" />
                        <div>
                          <p className="text-xs font-semibold text-gray-900">{log.actor.name}</p>
                          <p className="text-xs text-gray-400">{log.actor.email}</p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">System</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={actionConfig[log.action]?.variant ?? 'neutral'}>
                      {actionConfig[log.action]?.label ?? log.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs text-gray-700 font-mono">{log.entity}</p>
                    <p className="text-xs text-gray-400 truncate max-w-[140px]">{log.entity_id}</p>
                  </td>
                  <td className="px-4 py-3">
                    {log.metadata && (
                      <pre className="text-xs text-gray-500 max-w-[280px] overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(log.metadata, null, 2)}
                      </pre>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <p className="text-xs text-gray-500">
              Showing {from + 1}–{Math.min(from + PAGE_SIZE, count ?? 0)} of {count} entries
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/audit-log?${new URLSearchParams({ ...(q ? { q } : {}), ...(actionFilter ? { action: actionFilter } : {}), page: String(page - 1) })}`}
                  className="px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg hover:bg-gray-50">
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/audit-log?${new URLSearchParams({ ...(q ? { q } : {}), ...(actionFilter ? { action: actionFilter } : {}), page: String(page + 1) })}`}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1E6FFF] text-white rounded-lg hover:bg-[#1558CC]">
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
