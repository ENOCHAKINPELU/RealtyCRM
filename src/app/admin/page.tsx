import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';
import { Building2 } from 'lucide-react';

export default async function AdminCompaniesPage() {
  const supabase = await createClient();
  const { data: companies } = await supabase
    .from('companies')
    .select('id, name, status, trial_ends_at, access_expires_at, created_at')
    .order('created_at', { ascending: false });

  const now = new Date();

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">Companies</h1>
        <p className="text-sm text-gray-500 mt-1">Every tenant on the platform.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Company</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Status</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Trial ends</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Access expires</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Signed up</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {companies?.map((c) => {
              const expired = c.status !== 'exempt' && new Date(c.access_expires_at) < now;
              return (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/companies/${c.id}`} className="flex items-center gap-2 font-semibold text-gray-900 hover:text-[#1E6FFF]">
                      <Building2 className="w-4 h-4 text-gray-400" /> {c.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {c.status === 'exempt' ? (
                      <Badge variant="info">Exempt</Badge>
                    ) : expired ? (
                      <Badge variant="danger">Locked</Badge>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{formatDate(c.trial_ends_at)}</td>
                  <td className="px-4 py-3 text-gray-600">{c.status === 'exempt' ? '—' : formatDate(c.access_expires_at)}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(c.created_at)}</td>
                </tr>
              );
            })}
            {(!companies || companies.length === 0) && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-gray-400">No companies yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
