'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { UserPlus } from 'lucide-react';

const roleOptions = [
  { value: 'sales_executive', label: 'Sales Executive' },
  { value: 'sales_manager', label: 'Sales Manager' },
  { value: 'administrator', label: 'Administrator' },
];

export function InviteUserButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    const form = new FormData(e.currentTarget);

    const res = await fetch('/api/users/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: form.get('email'),
        name: form.get('name'),
        role: form.get('role'),
        password: form.get('password'),
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? 'Failed to create user');
      return;
    }

    setSuccess(`${form.get('name')} has been added successfully.`);
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} leftIcon={<UserPlus className="w-4 h-4" />}>
        Invite User
      </Button>
      <Modal open={open} onClose={() => { setOpen(false); setError(''); setSuccess(''); }} title="Invite Team Member">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
        {success && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-4">
            <p className="text-sm text-emerald-700 font-semibold">{success}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input name="name" label="Full Name" required placeholder="Tunde Adeyemi" />
          <Input name="email" label="Email" type="email" required placeholder="tunde@company.com" />
          <Input name="password" label="Temporary Password" type="password" required placeholder="Min. 8 characters" minLength={8} />
          <Select name="role" label="Role" required options={roleOptions} />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => { setOpen(false); setError(''); setSuccess(''); }} className="flex-1">Close</Button>
            <Button type="submit" loading={loading} className="flex-1">Create User</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
