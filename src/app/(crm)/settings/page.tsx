import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/settings/ProfileForm';
import { PasswordForm } from '@/components/settings/PasswordForm';
import type { User } from '@/lib/types';

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) redirect('/login');

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .single();

  if (!profile) redirect('/login');

  return (
    <div className="p-6 max-w-2xl">
      <div className="mb-8">
        <p className="text-xs font-bold tracking-widest text-[#1E6FFF] uppercase font-mono mb-1">Account</p>
        <h1 className="text-2xl font-extrabold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your profile and account preferences.</p>
      </div>

      <div className="space-y-6">
        <ProfileForm user={profile as User} />
        <PasswordForm />
      </div>
    </div>
  );
}
