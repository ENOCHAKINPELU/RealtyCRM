import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const phone = req.nextUrl.searchParams.get('phone')?.trim();
  const email = req.nextUrl.searchParams.get('email')?.trim();
  const excludeId = req.nextUrl.searchParams.get('exclude');

  if (!phone && !email) return NextResponse.json({ duplicate: null });

  let query = supabase
    .from('leads')
    .select('id, lead_id, full_name, phone_number, email_address, status')
    .limit(1);

  if (phone) {
    query = query.eq('phone_number', phone);
  } else if (email) {
    query = query.eq('email_address', email);
  }

  if (excludeId) {
    query = query.neq('id', excludeId);
  }

  const { data } = await query.maybeSingle();
  return NextResponse.json({ duplicate: data ?? null });
}
