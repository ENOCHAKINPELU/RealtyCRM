'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Check } from 'lucide-react';

export function MarkReadButton({ notificationId }: { notificationId: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  async function markRead() {
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId);

    startTransition(() => router.refresh());
  }

  return (
    <button
      onClick={markRead}
      disabled={isPending}
      title="Mark as read"
      className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-[#1E6FFF] hover:bg-blue-50 transition-colors"
    >
      <Check className="w-3.5 h-3.5" />
    </button>
  );
}
