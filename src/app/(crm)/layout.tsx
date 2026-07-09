import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import type { User } from '@/lib/types';

export default async function CRMLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();

  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) redirect('/login');

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .single();

  if (!profile) redirect('/login');

  const { count: unreadCount } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', authUser.id)
    .is('read_at', null);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar userRole={profile.role} unreadNotifications={unreadCount ?? 0} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header user={profile as User} />
        <main className="flex-1 overflow-y-auto pt-0 lg:pt-0">
          {/* Mobile top padding to clear the hamburger button */}
          <div className="lg:hidden h-14" />
          {children}
        </main>
      </div>
    </div>
  );
}
