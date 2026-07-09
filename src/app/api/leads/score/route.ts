import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// POST /api/leads/score  body: { leadId } — computes + saves score via DB function
// GET  /api/leads/score?all=1 — recomputes scores for all active leads (admin only)
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { leadId } = await req.json();
  if (!leadId) return NextResponse.json({ error: 'leadId required' }, { status: 400 });

  const { data, error } = await supabase.rpc('compute_lead_score', { lead_uuid: leadId });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ score: data });
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  if (!['administrator', 'sales_manager'].includes(profile?.role ?? '')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const all = req.nextUrl.searchParams.get('all');
  if (!all) return NextResponse.json({ error: 'Use ?all=1' }, { status: 400 });

  const { data: leads } = await supabase
    .from('leads')
    .select('id')
    .eq('status', 'active');

  if (!leads) return NextResponse.json({ updated: 0 });

  let updated = 0;
  for (const lead of leads) {
    await supabase.rpc('compute_lead_score', { lead_uuid: lead.id });
    updated++;
  }

  return NextResponse.json({ updated });
}
