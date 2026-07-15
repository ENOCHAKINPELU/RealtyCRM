import { createClient } from '@/lib/supabase/server';
import { getSessionProfile } from '@/lib/auth';
import { PlatformSettingsForm } from '@/components/admin/PlatformSettingsForm';
import type { PlatformSettings } from '@/lib/types';

export default async function AdminSettingsPage() {
  const session = await getSessionProfile();
  const supabase = await createClient();
  const { data: settings } = await supabase.from('platform_settings').select('*').eq('id', 1).single();

  return (
    <div className="p-6 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">Platform Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Bank details and contact info shown to companies whose access has expired.</p>
      </div>
      <PlatformSettingsForm settings={settings as PlatformSettings} userId={session!.user.id} />
    </div>
  );
}
