import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

// POST: create a new user without affecting the admin's session
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role, company_id').eq('id', user.id).single();
  if (profile?.role !== 'administrator') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { email, name, role, password } = await req.json();
  if (!email || !name || !role || !password) {
    return NextResponse.json({ error: 'email, name, role, password are required' }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
  }
  if (role === 'super_admin') {
    return NextResponse.json({ error: 'Cannot invite a super_admin' }, { status: 400 });
  }

  // Use service-role client so no session is created for the new user
  const adminClient = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const { data: newUser, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (authError) return NextResponse.json({ error: authError.message }, { status: 400 });

  // Insert into our users table
  const { error: insertError } = await adminClient.from('users').insert({
    id: newUser.user.id,
    name,
    email,
    role,
    status: 'active',
    company_id: profile.company_id,
  });

  if (insertError) {
    // Clean up the auth user if profile insert fails
    await adminClient.auth.admin.deleteUser(newUser.user.id);
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Audit log
  await supabase.from('audit_logs').insert({
    user_id: user.id,
    action: 'invite_user',
    entity: 'users',
    entity_id: newUser.user.id,
    metadata: { name, email, role },
  });

  return NextResponse.json({ success: true, userId: newUser.user.id });
}
