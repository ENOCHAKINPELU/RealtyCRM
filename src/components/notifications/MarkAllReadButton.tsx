'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function MarkAllReadButton({ userId }: { userId: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  async function markAll() {
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);

    startTransition(() => router.refresh());
  }

  return (
    <Button
      variant="outline"
      size="sm"
      leftIcon={<CheckCheck className="w-4 h-4" />}
      onClick={markAll}
      disabled={isPending}
    >
      Mark all read
    </Button>
  );
}
