'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Pencil } from 'lucide-react';

interface Props {
  userId: string;
  currentRole: string;
  currentStatus: string;
  userName: string;
  isSelf: boolean;
}

const roleOptions = [
  { value: 'administrator', label: 'Administrator' },
  { value: 'sales_manager', label: 'Sales Manager' },
  { value: 'sales_executive', label: 'Sales Executive' },
];

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export function EditUserButton({ userId, currentRole, currentStatus, userName, isSelf }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    await supabase.from('users').update({
      role: form.get('role'),
      status: form.get('status'),
    }).eq('id', userId);

    // Audit log
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('audit_logs').insert({
      user_id: user?.id,
      action: 'update_user',
      entity: 'users',
      entity_id: userId,
      metadata: { role: form.get('role'), status: form.get('status') },
    });

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  if (isSelf) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} leftIcon={<Pencil className="w-3.5 h-3.5" />}>
        Edit
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Edit User: ${userName}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select name="role" label="Role" required options={roleOptions} defaultValue={currentRole} />
          <Select name="status" label="Status" required options={statusOptions} defaultValue={currentStatus} />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
