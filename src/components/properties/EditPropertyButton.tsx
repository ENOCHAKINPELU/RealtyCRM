'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Pencil } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PROPERTY_TYPE_LABELS, type Property } from '@/lib/types';

export function EditPropertyButton({ property }: { property: Property }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);

    await supabase.from('properties').update({
      name: form.get('name'),
      type: form.get('type'),
      location: form.get('location'),
      price: Number(form.get('price')),
      description: form.get('description') || null,
      status: form.get('status'),
    }).eq('id', property.id);

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  const typeOptions = Object.entries(PROPERTY_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }));
  const statusOptions = [
    { value: 'available', label: 'Available' },
    { value: 'reserved', label: 'Reserved' },
    { value: 'sold', label: 'Sold' },
  ];

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} leftIcon={<Pencil className="w-4 h-4" />}>
        Edit
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit Property" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input name="name" label="Property Name" required defaultValue={property.name} />
          <div className="grid grid-cols-2 gap-4">
            <Select name="type" label="Type" required options={typeOptions} defaultValue={property.type} />
            <Select name="status" label="Status" required options={statusOptions} defaultValue={property.status} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input name="location" label="Location" required defaultValue={property.location} />
            <Input name="price" label="Price (₦)" type="number" required defaultValue={property.price} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Description</label>
            <textarea name="description" rows={3}
              defaultValue={property.description ?? ''}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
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
