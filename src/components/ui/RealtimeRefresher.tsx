'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export interface TableWatch {
  table: string;
  filter?: string;
  events?: ('INSERT' | 'UPDATE' | 'DELETE')[];
}

interface RealtimeRefresherProps {
  /** Tables to watch. Pass a plain string for a single table, or an array for many. */
  tables: (TableWatch | string)[];
}

/**
 * Drop this into any Server Component page to get automatic data refresh
 * whenever the watched Supabase tables change. Calls router.refresh() which
 * re-runs the Server Component's data fetching without a full navigation.
 */
export function RealtimeRefresher({ tables }: RealtimeRefresherProps) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();

    function scheduleRefresh() {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => router.refresh(), 400);
    }

    const watches: TableWatch[] = tables.map(t =>
      typeof t === 'string' ? { table: t } : t
    );

    const channels = watches.map((watch, i) => {
      const events = watch.events ?? ['INSERT', 'UPDATE', 'DELETE'];
      const channelId = `rt_${watch.table}_${i}`;
      const channel = supabase.channel(channelId);

      events.forEach(event => {
        channel.on(
          'postgres_changes' as Parameters<typeof channel.on>[0],
          {
            event,
            schema: 'public',
            table: watch.table,
            ...(watch.filter ? { filter: watch.filter } : {}),
          },
          scheduleRefresh
        );
      });

      channel.subscribe();
      return channel;
    });

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      channels.forEach(ch => supabase.removeChannel(ch));
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
