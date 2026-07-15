import { createClient as createServiceClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

// Creates notifications for activities due tomorrow, across every company.
// Vercel Cron has no user session, so this uses the service-role client and
// carries company_id through explicitly (RLS would otherwise return zero
// rows for an unauthenticated request).
export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}

async function handle(_req: NextRequest) {
  const supabase = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const { data: activities } = await supabase
    .from('activities')
    .select(`
      id, company_id, type, due_date, assigned_user_id,
      lead:leads(id, full_name)
    `)
    .eq('status', 'pending')
    .eq('due_date', tomorrowStr);

  if (!activities || activities.length === 0) {
    return NextResponse.json({ message: 'No activities due tomorrow', notified: 0 });
  }

  const notifications = activities.map((a: any) => ({
    user_id: a.assigned_user_id,
    company_id: a.company_id,
    event_type: 'follow_up_due',
    title: 'Follow-up due tomorrow',
    message: `${a.type.replace(/_/g, ' ')} with ${a.lead?.full_name} is due tomorrow (${tomorrowStr}).`,
    lead_id: a.lead?.id ?? null,
  }));

  const { error } = await supabase.from('notifications').insert(notifications);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ message: 'Reminders sent', notified: notifications.length });
}
