'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ACTIVITY_TYPE_LABELS } from '@/lib/types';

interface LogActivityButtonProps {
  leadId: string;
  size?: 'sm' | 'md';
}

export function LogActivityButton({ leadId, size = 'md' }: LogActivityButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const { data: { user } } = await supabase.auth.getUser();

    await supabase.from('activities').insert({
      lead_id: leadId,
      type: form.get('type'),
      assigned_user_id: user?.id,
      due_date: form.get('due_date'),
      priority: form.get('priority'),
      notes: form.get('notes') || null,
      status: 'pending',
    });

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  const typeOptions = Object.entries(ACTIVITY_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }));
  const priorityOptions = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
  ];

  return (
    <>
      <Button
        size={size}
        variant={size === 'sm' ? 'outline' : 'primary'}
        onClick={() => setOpen(true)}
        leftIcon={<Plus className="w-4 h-4" />}
      >
        Log Activity
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Log Activity / Follow-Up">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select name="type" label="Activity Type" required options={typeOptions} placeholder="Select type…" />
          <Input name="due_date" label="Due Date" type="datetime-local" required />
          <Select name="priority" label="Priority" options={priorityOptions} />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Notes</label>
            <textarea
              name="notes"
              rows={3}
              placeholder="What was discussed or what action is needed?"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Log Activity</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
