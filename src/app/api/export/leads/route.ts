import { createClient } from '@/lib/supabase/server';
import { NextResponse, NextRequest } from 'next/server';

export async function GET(_req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: leads } = await supabase
    .from('leads')
    .select(`
      lead_id, full_name, phone_number, email_address, source, status,
      preferred_location, budget_min, budget_max, property_type, created_at,
      assigned_user:users!leads_assigned_user_id_fkey(name),
      opportunity:opportunities(stage, value)
    `)
    .order('created_at', { ascending: false });

  if (!leads) {
    return NextResponse.json({ error: 'No data' }, { status: 500 });
  }

  const headers = ['Lead ID', 'Full Name', 'Phone', 'Email', 'Source', 'Status', 'Location', 'Budget Min', 'Budget Max', 'Property Type', 'Pipeline Stage', 'Opportunity Value', 'Agent', 'Created At'];
  const rows = (leads as any[]).map(l => [
    l.lead_id,
    l.full_name,
    l.phone_number,
    l.email_address ?? '',
    l.source,
    l.status,
    l.preferred_location ?? '',
    l.budget_min ?? '',
    l.budget_max ?? '',
    l.property_type ?? '',
    l.opportunity?.stage ?? '',
    l.opportunity?.value ?? '',
    l.assigned_user?.name ?? '',
    l.created_at ? new Date(l.created_at).toISOString() : '',
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="leads-export-${new Date().toISOString().split('T')[0]}.csv"`,
    },
  });
}
