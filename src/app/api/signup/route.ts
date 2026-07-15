import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

const TRIAL_DAYS = 14;

// POST: self-serve tenant onboarding — creates a company + its first
// administrator. No caller session exists yet, so this always runs via the
// service-role client, mirroring src/app/api/users/invite/route.ts.
export async function POST(req: NextRequest) {
  const { companyName, name, email, password } = await req.json();

  if (!companyName || !name || !email || !password) {
    return NextResponse.json({ error: 'companyName, name, email, password are required' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
  }

  const adminClient = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 86400000).toISOString();

  const { data: company, error: companyError } = await adminClient
    .from('companies')
    .insert({
      name: companyName,
      status: 'active',
      trial_ends_at: trialEndsAt,
      access_expires_at: trialEndsAt,
    })
    .select()
    .single();

  if (companyError) {
    return NextResponse.json({ error: companyError.message }, { status: 500 });
  }

  const { data: newUser, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (authError) {
    await adminClient.from('companies').delete().eq('id', company.id);
    return NextResponse.json({ error: authError.message }, { status: 400 });
  }

  const { error: profileError } = await adminClient.from('users').insert({
    id: newUser.user.id,
    name,
    email,
    role: 'administrator',
    status: 'active',
    company_id: company.id,
  });

  if (profileError) {
    await adminClient.auth.admin.deleteUser(newUser.user.id);
    await adminClient.from('companies').delete().eq('id', company.id);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
