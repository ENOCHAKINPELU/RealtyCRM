'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Plus, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { LEAD_SOURCE_LABELS, PROPERTY_TYPE_LABELS } from '@/lib/types';

interface DuplicateLead { id: string; lead_id: string; full_name: string; status: string }

export function NewLeadButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [duplicate, setDuplicate] = useState<DuplicateLead | null>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function checkDuplicate(phone: string) {
    if (!phone || phone.length < 7) { setDuplicate(null); return; }
    const res = await fetch(`/api/leads/check-duplicate?phone=${encodeURIComponent(phone)}`);
    const data = await res.json();
    setDuplicate(data.duplicate ?? null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const form = new FormData(e.currentTarget);
    const payload = {
      full_name: form.get('full_name') as string,
      phone_number: form.get('phone_number') as string,
      email_address: form.get('email_address') as string || null,
      preferred_location: form.get('preferred_location') as string || null,
      budget_min: form.get('budget_min') || null,
      budget_max: form.get('budget_max') || null,
      property_type: form.get('property_type') as string || null,
      source: form.get('source') as string,
    };

    const res = await fetch('/api/leads/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await res.json();

    if (!res.ok) {
      setError(result.error || 'Failed to create lead');
      setLoading(false);
      return;
    }

    setOpen(false);
    setLoading(false);
    router.refresh();
    router.push(`/leads/${result.lead.id}`);
  }

  const sourceOptions = Object.entries(LEAD_SOURCE_LABELS).map(([v, l]) => ({ value: v, label: l }));
  const typeOptions = [{ value: '', label: 'Not specified' }, ...Object.entries(PROPERTY_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))];

  return (
    <>
      <Button onClick={() => setOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
        New Lead
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Capture New Lead" size="lg">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          {duplicate && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Possible duplicate detected</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  A lead with this phone already exists:{' '}
                  <Link href={`/leads/${duplicate.id}`} className="font-bold underline" onClick={() => setOpen(false)}>
                    {duplicate.full_name} ({duplicate.lead_id})
                  </Link>
                </p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input name="full_name" label="Full Name" required placeholder="John Doe" />
            <Input
              name="phone_number"
              label="Phone Number"
              required
              placeholder="+234 800 000 0000"
              ref={phoneRef}
              onBlur={e => checkDuplicate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input name="email_address" label="Email Address" type="email" placeholder="john@example.com" />
            <Input name="preferred_location" label="Preferred Location" placeholder="Lekki, Lagos" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input name="budget_min" label="Budget Min (₦)" type="number" placeholder="5000000" />
            <Input name="budget_max" label="Budget Max (₦)" type="number" placeholder="20000000" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select name="source" label="Lead Source" required options={sourceOptions} placeholder="Select source…" />
            <Select name="property_type" label="Property Type" options={typeOptions} />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Create Lead</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
