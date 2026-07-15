import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getSessionProfile } from '@/lib/auth';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';

export default async function CRMLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionProfile();
  if (!session) redirect('/login');

  const { user: profile } = session;
  if (profile.role === 'super_admin') redirect('/admin');

  const supabase = await createClient();

  const { data: company } = await supabase
    .from('companies')
    .select('status, access_expires_at')
    .eq('id', profile.company_id)
    .single();

  const isActive = company && (company.status === 'exempt' || new Date(company.access_expires_at) > new Date());
  if (!isActive) redirect('/billing-locked');

  const { count: unreadCount } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', profile.id)
    .is('read_at', null);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar userRole={profile.role} unreadNotifications={unreadCount ?? 0} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header user={profile} />
        <main className="flex-1 overflow-y-auto pt-0 lg:pt-0">
          {/* Mobile top padding to clear the hamburger button */}
          <div className="lg:hidden h-14" />
          {children}
        </main>
      </div>
    </div>
  );
}
