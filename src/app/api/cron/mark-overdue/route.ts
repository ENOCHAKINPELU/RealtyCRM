import { createClient as createServiceClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// Runs across every company (Vercel Cron has no user session, so this must
// use the service-role client and carry company_id through explicitly —
// RLS would otherwise return zero rows for an unauthenticated request).
async function markOverdue() {
  const supabase = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  const today = new Date().toISOString().split('T')[0];

  // Fetch before updating so we can notify
  const { data: toMark } = await supabase
    .from('activities')
    .select('id, company_id, type, assigned_user_id, lead:leads(id, full_name)')
    .eq('status', 'pending')
    .lt('due_date', today);

  if (!toMark || toMark.length === 0) {
    return NextResponse.json({ updated: 0, timestamp: new Date().toISOString() });
  }

  const ids = toMark.map(a => a.id);

  const { error } = await supabase
    .from('activities')
    .update({ status: 'overdue' })
    .in('id', ids);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Notify assigned agents for each overdue activity
  const notifications = toMark
    .filter(a => a.assigned_user_id)
    .map((a: any) => ({
      user_id: a.assigned_user_id,
      company_id: a.company_id,
      event_type: 'follow_up_overdue',
      title: 'Overdue follow-up',
      message: `${(a.type as string).replace(/_/g, ' ')} with ${a.lead?.full_name} is now overdue.`,
      lead_id: a.lead?.id ?? null,
    }));

  if (notifications.length > 0) {
    await supabase.from('notifications').insert(notifications);
  }

  return NextResponse.json({ updated: ids.length, timestamp: new Date().toISOString() });
}

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return markOverdue();
}

export async function GET() {
  return markOverdue();
}
