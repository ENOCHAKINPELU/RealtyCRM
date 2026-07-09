'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import type { User } from '@/lib/types';

export function ProfileForm({ user }: { user: User }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    const form = new FormData(e.currentTarget);
    const name = form.get('name') as string;

    await supabase.from('users').update({ name }).eq('id', user.id);

    setLoading(false);
    setSuccess(true);
    router.refresh();
    setTimeout(() => setSuccess(false), 3000);
  }

  const roleLabels: Record<string, string> = {
    administrator: 'Administrator',
    sales_manager: 'Sales Manager',
    sales_executive: 'Sales Executive',
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile Information</CardTitle>
      </CardHeader>
      <div className="flex items-center gap-4 mb-6">
        <Avatar name={user.name} size="lg" />
        <div>
          <p className="font-bold text-gray-900">{user.name}</p>
          <p className="text-sm text-gray-500">{user.email}</p>
          <span className="inline-block mt-1 text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
            {roleLabels[user.role] ?? user.role}
          </span>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input name="name" label="Full Name" required defaultValue={user.name} />
        <Input name="email" label="Email Address" type="email" disabled defaultValue={user.email}
          className="bg-gray-50 text-gray-500 cursor-not-allowed" />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={loading}>Save Changes</Button>
          {success && <p className="text-sm text-emerald-600 font-semibold">Profile updated!</p>}
        </div>
      </form>
    </Card>
  );
}
