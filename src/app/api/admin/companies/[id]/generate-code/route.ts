import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

function generateCode(): string {
  // High-entropy, human-typeable: groups of 4 uppercase alnum chars.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous 0/O/1/I
  const bytes = crypto.randomBytes(16);
  const raw = Array.from(bytes).map((b) => alphabet[b % alphabet.length]).join('');
  return raw.match(/.{1,4}/g)!.join('-');
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: companyId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { extendsDays, notes } = await req.json().catch(() => ({ extendsDays: 30, notes: undefined }));

  const { data, error } = await supabase
    .from('access_codes')
    .insert({
      company_id: companyId,
      code: generateCode(),
      extends_days: extendsDays ?? 30,
      issued_by: user.id,
      notes,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'This company already has an unredeemed code pending.' }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ code: data.code });
}
