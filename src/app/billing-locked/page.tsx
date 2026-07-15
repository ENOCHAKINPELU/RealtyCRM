import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { RedeemCodeForm } from '@/components/billing/RedeemCodeForm';
import { AlertTriangle, Building2, Mail, Phone } from 'lucide-react';

export default async function BillingLockedPage() {
  const session = await getSessionProfile();
  if (!session) redirect('/login');
  if (session.user.role === 'super_admin') redirect('/admin');

  const supabase = await createClient();

  const { data: company } = await supabase
    .from('companies')
    .select('name, status, trial_ends_at, access_expires_at')
    .eq('id', session.user.company_id)
    .single();

  const isActive = company && (company.status === 'exempt' || new Date(company.access_expires_at) > new Date());
  if (isActive) redirect('/dashboard');

  const { data: settings } = await supabase
    .from('platform_settings')
    .select('*')
    .eq('id', 1)
    .single();

  const isTrial = company && new Date(company.trial_ends_at) > new Date();

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-1">
            {isTrial ? 'Trial ending soon' : `${company?.name ?? 'Your'}'s access has expired`}
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            To keep using RealtyCRM, make a transfer using the details below, then contact us with your payment reference. We'll send you an access code to unlock your account for another 30 days.
          </p>

          <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm mb-6">
            {settings?.bank_name && (
              <div className="flex justify-between"><span className="text-gray-500">Bank</span><span className="font-semibold text-gray-900">{settings.bank_name}</span></div>
            )}
            {settings?.bank_account_name && (
              <div className="flex justify-between"><span className="text-gray-500">Account name</span><span className="font-semibold text-gray-900">{settings.bank_account_name}</span></div>
            )}
            {settings?.bank_account_number && (
              <div className="flex justify-between"><span className="text-gray-500">Account number</span><span className="font-semibold text-gray-900 font-mono">{settings.bank_account_number}</span></div>
            )}
            {settings?.price_note && (
              <div className="pt-2 border-t border-gray-200 text-gray-600">{settings.price_note}</div>
            )}
            {!settings?.bank_name && !settings?.bank_account_number && (
              <p className="text-gray-400 flex items-center gap-2"><Building2 className="w-4 h-4" /> Payment details not yet configured — contact us directly.</p>
            )}
            {settings?.support_email && (
              <div className="flex items-center gap-2 pt-2 border-t border-gray-200 text-gray-600">
                <Mail className="w-3.5 h-3.5" /> {settings.support_email}
              </div>
            )}
            {settings?.support_phone && (
              <div className="flex items-center gap-2 text-gray-600">
                <Phone className="w-3.5 h-3.5" /> {settings.support_phone}
              </div>
            )}
          </div>

          <RedeemCodeForm />
        </div>
      </div>
    </div>
  );
}
