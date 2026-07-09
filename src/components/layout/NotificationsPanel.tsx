'use client';

import { useState, useEffect, useRef } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { timeAgo } from '@/lib/utils';
import Link from 'next/link';

const supabase = createClient();

interface Notification {
  id: string;
  event_type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
  payload?: Record<string, string>;
}

const eventIcons: Record<string, string> = {
  lead_assigned: '👤',
  lead_reassigned: '🔄',
  follow_up_due: '⏰',
  follow_up_overdue: '🚨',
  inspection_scheduled: '📅',
  inspection_completed: '✅',
  opportunity_stalled: '⚠️',
  deal_closed_won: '🎉',
};

export function NotificationsPanel() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  async function loadNotifications(uid: string) {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(20);
    setNotifications(data ?? []);
    setUnread((data ?? []).filter(n => !n.read_at).length);
  }

  // Bootstrap: get user then load initial data
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      setUserId(user.id);
      loadNotifications(user.id);
    });
  }, []);

  // Realtime: subscribe once userId is known, filter to current user only
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, () => loadNotifications(userId))
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, () => loadNotifications(userId))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  async function markAllRead() {
    if (!userId) return;
    await supabase.from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);
    loadNotifications(userId);
  }

  async function markRead(id: string) {
    if (!userId) return;
    await supabase.from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id);
    loadNotifications(userId);
  }

  return (
    <div ref={panelRef} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center px-1">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-white border border-gray-200 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Notifications</h3>
              {unread > 0 && <p className="text-xs text-gray-500">{unread} unread</p>}
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button onClick={markAllRead}
                  className="text-xs text-[#1E6FFF] font-semibold hover:underline px-2 py-1">
                  Mark all read
                </button>
              )}
              <button onClick={() => setOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-gray-50">
            {notifications.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-gray-400">
                No notifications yet.
              </div>
            )}
            {notifications.map(n => (
              <div
                key={n.id}
                className={`flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors ${!n.read_at ? 'bg-blue-50/40' : ''}`}
              >
                <span className="text-xl mt-0.5 shrink-0">{eventIcons[n.event_type] ?? '🔔'}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 leading-snug">{n.title}</p>
                  <p className="text-xs text-gray-600 mt-0.5 leading-snug">{n.message}</p>
                  <p className="text-xs text-gray-400 mt-1">{timeAgo(n.created_at)}</p>
                </div>
                {!n.read_at && (
                  <button onClick={() => markRead(n.id)} className="shrink-0 p-1 text-[#1E6FFF] hover:bg-blue-100 rounded">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 px-4 py-2">
            <Link href="/follow-ups" onClick={() => setOpen(false)}
              className="text-xs text-[#1E6FFF] font-semibold hover:underline">
              View all follow-ups →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
