import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import Link from 'next/link';
import { SignOutButton } from '@/components/admin/SignOutButton';
import { Building2, Settings } from 'lucide-react';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionProfile();
  if (!session) redirect('/login');
  if (session.user.role !== 'super_admin') redirect('/dashboard');

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-64 shrink-0 bg-[#060D1C] flex flex-col">
        <div className="px-5 py-5 border-b border-white/[0.07]">
          <span className="font-extrabold text-xl tracking-tight">
            <span className="text-white">Realty</span>
            <span className="text-[#00C8FF]">CRM</span>
          </span>
          <p className="text-[10px] font-bold tracking-widest text-white/30 uppercase mt-1">Platform Admin</p>
        </div>
        <nav className="flex-1 px-2 py-4">
          <ul className="space-y-0.5">
            <li>
              <Link href="/admin" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors">
                <Building2 className="w-4 h-4" /> Companies
              </Link>
            </li>
            <li>
              <Link href="/admin/settings" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors">
                <Settings className="w-4 h-4" /> Settings
              </Link>
            </li>
          </ul>
        </nav>
        <div className="px-2 pb-4">
          <SignOutButton />
        </div>
      </aside>
      <div className="flex-1 overflow-y-auto bg-gray-50">
        {children}
      </div>
    </div>
  );
}
