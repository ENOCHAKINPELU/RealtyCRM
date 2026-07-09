'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Pencil } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { LEAD_SOURCE_LABELS, PROPERTY_TYPE_LABELS, type Lead } from '@/lib/types';

export function EditLeadButton({ lead }: { lead: Lead }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const form = new FormData(e.currentTarget);

    const { error: err } = await supabase.from('leads').update({
      full_name: form.get('full_name'),
      phone_number: form.get('phone_number'),
      email_address: form.get('email_address') || null,
      preferred_location: form.get('preferred_location') || null,
      budget_min: form.get('budget_min') ? Number(form.get('budget_min')) : null,
      budget_max: form.get('budget_max') ? Number(form.get('budget_max')) : null,
      property_type: form.get('property_type') || null,
      source: form.get('source'),
    }).eq('id', lead.id);

    if (err) { setError(err.message); setLoading(false); return; }
    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  const sourceOptions = Object.entries(LEAD_SOURCE_LABELS).map(([v, l]) => ({ value: v, label: l }));
  const typeOptions = [{ value: '', label: 'Not specified' }, ...Object.entries(PROPERTY_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))];

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} leftIcon={<Pencil className="w-4 h-4" />}>
        Edit Lead
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit Lead" size="lg">
        {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 text-sm text-red-700">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input name="full_name" label="Full Name" required defaultValue={lead.full_name} />
            <Input name="phone_number" label="Phone Number" required defaultValue={lead.phone_number} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input name="email_address" label="Email" type="email" defaultValue={lead.email_address ?? ''} />
            <Input name="preferred_location" label="Preferred Location" defaultValue={lead.preferred_location ?? ''} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input name="budget_min" label="Budget Min (₦)" type="number" defaultValue={lead.budget_min ?? ''} />
            <Input name="budget_max" label="Budget Max (₦)" type="number" defaultValue={lead.budget_max ?? ''} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select name="source" label="Lead Source" required options={sourceOptions} defaultValue={lead.source} />
            <Select name="property_type" label="Property Type" options={typeOptions} defaultValue={lead.property_type ?? ''} />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
