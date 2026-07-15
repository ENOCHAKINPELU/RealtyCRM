'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import type { PlatformSettings } from '@/lib/types';

export function PlatformSettingsForm({ settings, userId }: { settings: PlatformSettings; userId: string }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    const form = new FormData(e.currentTarget);

    await supabase.from('platform_settings').update({
      bank_name: form.get('bank_name') as string,
      bank_account_name: form.get('bank_account_name') as string,
      bank_account_number: form.get('bank_account_number') as string,
      support_email: form.get('support_email') as string,
      support_phone: form.get('support_phone') as string,
      price_note: form.get('price_note') as string,
      updated_by: userId,
    }).eq('id', 1);

    setLoading(false);
    setSuccess(true);
    router.refresh();
    setTimeout(() => setSuccess(false), 3000);
  }

  return (
    <Card>
      <CardHeader><CardTitle>Payment details shown to locked-out companies</CardTitle></CardHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input name="bank_name" label="Bank name" defaultValue={settings.bank_name ?? ''} />
        <Input name="bank_account_name" label="Account name" defaultValue={settings.bank_account_name ?? ''} />
        <Input name="bank_account_number" label="Account number" defaultValue={settings.bank_account_number ?? ''} />
        <Input name="price_note" label="Pricing note" placeholder="e.g. ₦50,000/month" defaultValue={settings.price_note ?? ''} />
        <Input name="support_email" label="Support email" type="email" defaultValue={settings.support_email ?? ''} />
        <Input name="support_phone" label="Support phone / WhatsApp" defaultValue={settings.support_phone ?? ''} />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={loading}>Save</Button>
          {success && <p className="text-sm text-emerald-600 font-semibold">Saved!</p>}
        </div>
      </form>
    </Card>
  );
}
