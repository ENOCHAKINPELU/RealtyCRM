import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(_req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  const canExport = ['administrator', 'sales_manager'].includes(profile?.role ?? '');
  if (!canExport) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { data: activities } = await supabase
    .from('activities')
    .select(`
      id, type, status, priority, due_date, notes, created_at, completed_at,
      lead:leads(lead_id, full_name, phone_number),
      assigned_user:users!activities_assigned_user_id_fkey(name)
    `)
    .order('due_date', { ascending: false });

  const rows = (activities ?? []).map((a: any) => [
    a.lead?.lead_id ?? '',
    a.lead?.full_name ?? '',
    a.lead?.phone_number ?? '',
    a.type,
    a.status,
    a.priority,
    a.due_date ?? '',
    a.assigned_user?.name ?? '',
    a.notes ?? '',
    a.completed_at ? a.completed_at.substring(0, 10) : '',
    a.created_at.substring(0, 10),
  ]);

  const headers = ['Lead ID', 'Lead Name', 'Phone', 'Type', 'Status', 'Priority', 'Due Date', 'Assigned To', 'Notes', 'Completed At', 'Created'];
  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="activities-${new Date().toISOString().split('T')[0]}.csv"`,
    },
  });
}
