import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/utils';
import { Bell, CheckCheck, Info, AlertCircle, TrendingUp, CalendarCheck } from 'lucide-react';
import Link from 'next/link';
import { MarkAllReadButton } from '@/components/notifications/MarkAllReadButton';
import { MarkReadButton } from '@/components/notifications/MarkReadButton';

const typeIcons: Record<string, React.ElementType> = {
  lead_assigned: TrendingUp,
  inspection_scheduled: CalendarCheck,
  stage_changed: TrendingUp,
  activity_overdue: AlertCircle,
  default: Info,
};

const typeColors: Record<string, string> = {
  lead_assigned: 'bg-blue-100 text-blue-600',
  inspection_scheduled: 'bg-cyan-100 text-cyan-600',
  stage_changed: 'bg-violet-100 text-violet-600',
  activity_overdue: 'bg-red-100 text-red-600',
  default: 'bg-gray-100 text-gray-500',
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: notifications } = await supabase
    .from('notifications')
    .select('id, event_type, title, message, read_at, created_at, lead_id')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);

  const unread = notifications?.filter(n => !n.read_at) ?? [];
  const all = notifications ?? [];

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Bell className="w-5 h-5 text-[#1E6FFF]" />
            <h1 className="text-2xl font-extrabold text-gray-900">Notifications</h1>
          </div>
          <p className="text-sm text-gray-500">
            {unread.length > 0 ? `${unread.length} unread` : 'All caught up'}
          </p>
        </div>
        {unread.length > 0 && (
          <MarkAllReadButton userId={user.id} />
        )}
      </div>

      {all.length === 0 ? (
        <div className="text-center py-16">
          <CheckCheck className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-400">No notifications yet. You're all caught up!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {all.map(n => {
            const Icon = typeIcons[n.event_type] ?? typeIcons.default;
            const colorClass = typeColors[n.event_type] ?? typeColors.default;
            const isUnread = !n.read_at;

            return (
              <div
                key={n.id}
                className={`flex items-start gap-4 p-4 rounded-xl border transition-colors ${
                  isUnread ? 'bg-blue-50/50 border-blue-100' : 'bg-white border-gray-100'
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 ${colorClass}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm font-semibold ${isUnread ? 'text-gray-900' : 'text-gray-700'}`}>
                        {n.title}
                      </p>
                      {n.message && (
                        <p className="text-xs text-gray-500 mt-0.5">{n.message}</p>
                      )}
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-xs text-gray-400">{formatDate(n.created_at)}</span>
                        {n.lead_id && (
                          <Link href={`/leads/${n.lead_id}`}
                            className="text-xs text-[#1E6FFF] font-semibold hover:underline">
                            View lead →
                          </Link>
                        )}
                      </div>
                    </div>
                    {isUnread && <MarkReadButton notificationId={n.id} />}
                  </div>
                </div>
                {isUnread && (
                  <div className="w-2 h-2 rounded-full bg-[#1E6FFF] shrink-0 mt-1.5" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
