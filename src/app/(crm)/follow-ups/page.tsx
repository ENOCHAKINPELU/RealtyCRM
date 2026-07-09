import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/Badge';
import { formatDateTime } from '@/lib/utils';
import { ACTIVITY_TYPE_LABELS, type ActivityType, type ActivityStatus } from '@/lib/types';
import { CompleteActivityButton } from '@/components/follow-ups/CompleteActivityButton';
import { DeleteActivityButton } from '@/components/leads/DeleteActivityButton';
import { AlertCircle, Clock, CheckCircle2, Download } from 'lucide-react';
import Link from 'next/link';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';

import { SendRemindersButton } from '@/components/follow-ups/SendRemindersButton';

const statusConfig: Record<ActivityStatus, { label: string; variant: 'success' | 'warning' | 'danger'; icon: typeof CheckCircle2 }> = {
  pending: { label: 'Pending', variant: 'warning', icon: Clock },
  completed: { label: 'Completed', variant: 'success', icon: CheckCircle2 },
  overdue: { label: 'Overdue', variant: 'danger', icon: AlertCircle },
};

export default async function FollowUpsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();
  const isExecutive = profile?.role === 'sales_executive';
  const canDelete = ['administrator', 'sales_manager'].includes(profile?.role ?? '');

  let query = supabase
    .from('activities')
    .select(`
      id, type, due_date, priority, status, notes, created_at,
      lead:leads(id, lead_id, full_name),
      assigned_user:users!activities_assigned_user_id_fkey(name)
    `)
    .order('due_date', { ascending: true });

  if (isExecutive) query = query.eq('assigned_user_id', user!.id);

  const { data: activities } = await query;

  const overdue = activities?.filter(a => a.status === 'overdue') ?? [];
  const pending = activities?.filter(a => a.status === 'pending') ?? [];
  const completed = activities?.filter(a => a.status === 'completed') ?? [];

  return (
    <div className="p-6">
      <RealtimeRefresher tables={['activities']} />
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Follow-Ups</h1>
          <div className="flex gap-3 mt-1">
            <span className="text-sm text-red-600 font-semibold">{overdue.length} overdue</span>
            <span className="text-sm text-amber-600 font-semibold">{pending.length} pending</span>
            <span className="text-sm text-emerald-600 font-semibold">{completed.length} completed</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SendRemindersButton />
          {canDelete && (
            <a href="/api/export/activities"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#1E6FFF] border border-gray-200 rounded-lg px-3 py-2 transition-colors">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </a>
          )}
        </div>
      </div>

      <div className="space-y-6">
        {overdue.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <h2 className="text-sm font-bold text-red-700 uppercase tracking-wide">Overdue</h2>
            </div>
            <ActivityTable activities={overdue} canDelete={canDelete} />
          </section>
        )}
        {pending.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-bold text-amber-700 uppercase tracking-wide">Pending</h2>
            </div>
            <ActivityTable activities={pending} canDelete={canDelete} />
          </section>
        )}
        {completed.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-emerald-700 uppercase tracking-wide">Completed</h2>
            </div>
            <ActivityTable activities={completed} canDelete={canDelete} />
          </section>
        )}
        {activities?.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            No activities yet. Log interactions from the lead detail page.
          </div>
        )}
      </div>
    </div>
  );
}

function ActivityTable({ activities, canDelete }: { activities: any[]; canDelete: boolean }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50">
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Lead</th>
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Type</th>
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Due</th>
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Priority</th>
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Assigned To</th>
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Notes</th>
            <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {activities.map((activity) => (
            <tr key={activity.id} className="hover:bg-gray-50">
              <td className="px-4 py-3">
                <Link href={`/leads/${activity.lead?.id}`} className="hover:text-[#1E6FFF]">
                  <p className="font-semibold text-gray-900">{activity.lead?.full_name}</p>
                  <p className="text-xs font-mono text-gray-400">{activity.lead?.lead_id}</p>
                </Link>
              </td>
              <td className="px-4 py-3">
                <Badge variant="neutral">{ACTIVITY_TYPE_LABELS[activity.type as ActivityType]}</Badge>
              </td>
              <td className="px-4 py-3 text-gray-600 text-xs whitespace-nowrap">{formatDateTime(activity.due_date)}</td>
              <td className="px-4 py-3">
                <Badge variant={activity.priority === 'high' ? 'danger' : activity.priority === 'medium' ? 'warning' : 'neutral'}>
                  {activity.priority}
                </Badge>
              </td>
              <td className="px-4 py-3 text-gray-600 text-xs">{activity.assigned_user?.name ?? '—'}</td>
              <td className="px-4 py-3 text-gray-600 text-xs max-w-[180px] truncate">{activity.notes || '—'}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1">
                  {activity.status !== 'completed' && (
                    <CompleteActivityButton activityId={activity.id} />
                  )}
                  {canDelete && <DeleteActivityButton activityId={activity.id} />}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
