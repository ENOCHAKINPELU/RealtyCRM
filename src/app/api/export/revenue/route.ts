import { createClient } from '@/lib/supabase/server';
import { NextResponse, NextRequest } from 'next/server';

export async function GET(_req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  if (!['administrator', 'sales_manager'].includes(profile?.role ?? '')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data: opportunities } = await supabase
    .from('opportunities')
    .select(`
      id, stage, value, created_at, stage_updated_at,
      lead:leads(lead_id, full_name, source),
      property:properties(name, location),
      assigned_user:users!opportunities_assigned_user_id_fkey(name)
    `)
    .order('stage_updated_at', { ascending: false });

  if (!opportunities) {
    return NextResponse.json({ error: 'No data' }, { status: 500 });
  }

  const headers = ['Opportunity ID', 'Lead ID', 'Lead Name', 'Stage', 'Value (NGN)', 'Property', 'Agent', 'Source', 'Stage Updated'];
  const rows = opportunities.map((o: any) => [
    o.id,
    o.lead?.lead_id ?? '',
    o.lead?.full_name ?? '',
    o.stage,
    o.value ?? 0,
    o.property?.name ?? '',
    o.assigned_user?.name ?? '',
    o.lead?.source ?? '',
    o.stage_updated_at ? new Date(o.stage_updated_at).toISOString() : '',
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="revenue-export-${new Date().toISOString().split('T')[0]}.csv"`,
    },
  });
}
