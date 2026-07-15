import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { formatDateTime } from '@/lib/utils';
import { GenerateCodeButton } from '@/components/admin/GenerateCodeButton';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default async function AdminCompanyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: company } = await supabase.from('companies').select('*').eq('id', id).single();
  if (!company) notFound();

  const { data: users } = await supabase
    .from('users')
    .select('id, name, email, role, status, created_at')
    .eq('company_id', id)
    .order('created_at');

  const { data: codes } = await supabase
    .from('access_codes')
    .select('id, code, extends_days, issued_at, redeemed_at, notes')
    .eq('company_id', id)
    .order('issued_at', { ascending: false });

  const hasPending = !!codes?.some((c) => !c.redeemed_at);
  const isActive = company.status === 'exempt' || new Date(company.access_expires_at) > new Date();

  return (
    <div className="p-6 max-w-4xl">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 mb-4">
        <ArrowLeft className="w-4 h-4" /> All companies
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">{company.name}</h1>
        {company.status === 'exempt' ? (
          <Badge variant="info">Exempt</Badge>
        ) : isActive ? (
          <Badge variant="success">Active</Badge>
        ) : (
          <Badge variant="danger">Locked</Badge>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Subscription</CardTitle></CardHeader>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Trial ends</span><span className="font-semibold text-gray-900">{formatDateTime(company.trial_ends_at)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Access expires</span><span className="font-semibold text-gray-900">{company.status === 'exempt' ? 'Never (exempt)' : formatDateTime(company.access_expires_at)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Signed up</span><span className="font-semibold text-gray-900">{formatDateTime(company.created_at)}</span></div>
          </div>
          {company.status !== 'exempt' && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <GenerateCodeButton companyId={company.id} hasPending={hasPending} />
            </div>
          )}
        </Card>

        <Card>
          <CardHeader><CardTitle>Users ({users?.length ?? 0})</CardTitle></CardHeader>
          <div className="space-y-2">
            {users?.map((u) => (
              <div key={u.id} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-gray-900">{u.name}</p>
                  <p className="text-xs text-gray-400">{u.email}</p>
                </div>
                <Badge variant="neutral">{u.role}</Badge>
              </div>
            ))}
            {(!users || users.length === 0) && <p className="text-sm text-gray-400">No users.</p>}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader><CardTitle>Access code history</CardTitle></CardHeader>
        <div className="space-y-2">
          {codes?.map((c) => (
            <div key={c.id} className="flex items-center justify-between text-sm py-2 border-b border-gray-50 last:border-0">
              <code className="font-mono text-gray-700">{c.code}</code>
              <span className="text-gray-500">{c.extends_days} days</span>
              <span className="text-gray-500">{formatDateTime(c.issued_at)}</span>
              {c.redeemed_at ? (
                <Badge variant="success">Redeemed {formatDateTime(c.redeemed_at)}</Badge>
              ) : (
                <Badge variant="warning">Pending</Badge>
              )}
            </div>
          ))}
          {(!codes || codes.length === 0) && <p className="text-sm text-gray-400">No codes issued yet.</p>}
        </div>
      </Card>
    </div>
  );
}
