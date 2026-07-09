'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function CompleteActivityButton({ activityId }: { activityId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function complete() {
    setLoading(true);
    await supabase.from('activities').update({
      status: 'completed',
      completed_at: new Date().toISOString(),
    }).eq('id', activityId);
    setLoading(false);
    router.refresh();
  }

  return (
    <Button size="sm" variant="outline" loading={loading} onClick={complete} leftIcon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}>
      Done
    </Button>
  );
}
