import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { formatDate } from '@/lib/utils';
import { InviteUserButton } from '@/components/users/InviteUserButton';
import { EditUserButton } from '@/components/users/EditUserButton';

const roleLabels: Record<string, string> = {
  administrator: 'Administrator',
  sales_manager: 'Sales Manager',
  sales_executive: 'Sales Executive',
};

const roleColors: Record<string, 'danger' | 'warning' | 'info'> = {
  administrator: 'danger',
  sales_manager: 'warning',
  sales_executive: 'info',
};

export default async function UsersPage() {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', authUser!.id).single();

  if (!['administrator', 'sales_manager'].includes(profile?.role ?? '')) {
    redirect('/dashboard');
  }

  const isAdmin = profile?.role === 'administrator';

  const { data: users } = await supabase
    .from('users')
    .select('*')
    .order('created_at', { ascending: false });

  const usersWithCounts = await Promise.all(
    (users ?? []).map(async (u) => {
      const { count } = await supabase
        .from('leads')
        .select('id', { count: 'exact', head: true })
        .eq('assigned_user_id', u.id);
      return { ...u, leadCount: count ?? 0 };
    })
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#1E6FFF] uppercase font-mono mb-1">Administration</p>
          <h1 className="text-2xl font-extrabold text-gray-900">Users</h1>
          <p className="text-sm text-gray-500">
            {usersWithCounts.filter(u => u.status === 'active').length} active ·{' '}
            {usersWithCounts.filter(u => u.status === 'inactive').length} inactive
          </p>
        </div>
        {isAdmin && <InviteUserButton />}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">User</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Role</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Status</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Leads</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Joined</th>
              {isAdmin && <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {usersWithCounts.map((u) => (
              <tr key={u.id} className={`hover:bg-gray-50 transition-colors ${u.status === 'inactive' ? 'opacity-60' : ''}`}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} src={u.avatar_url} size="sm" />
                    <div>
                      <p className="font-semibold text-gray-900">{u.name}</p>
                      <p className="text-xs text-gray-500">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={roleColors[u.role]}>{roleLabels[u.role]}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={u.status === 'active' ? 'success' : 'neutral'}>{u.status}</Badge>
                </td>
                <td className="px-4 py-3 text-center font-mono font-bold text-gray-700">{u.leadCount}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(u.created_at)}</td>
                {isAdmin && (
                  <td className="px-4 py-3">
                    <EditUserButton
                      userId={u.id}
                      currentRole={u.role}
                      currentStatus={u.status}
                      userName={u.name}
                      isSelf={u.id === authUser!.id}
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
