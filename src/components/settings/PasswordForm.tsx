'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';

export function PasswordForm() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);
    const form = new FormData(e.currentTarget);
    const newPassword = form.get('new_password') as string;
    const confirmPassword = form.get('confirm_password') as string;

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      setLoading(false);
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) {
      setError(updateError.message);
    } else {
      setSuccess(true);
      (e.target as HTMLFormElement).reset();
      setTimeout(() => setSuccess(false), 4000);
    }
    setLoading(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Change Password</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input name="new_password" label="New Password" type="password" required placeholder="Min. 8 characters" />
        <Input name="confirm_password" label="Confirm New Password" type="password" required placeholder="Repeat new password" />
        {error && <p className="text-sm text-red-600 font-medium">{error}</p>}
        <div className="flex items-center gap-3">
          <Button type="submit" loading={loading}>Update Password</Button>
          {success && <p className="text-sm text-emerald-600 font-semibold">Password updated successfully!</p>}
        </div>
      </form>
    </Card>
  );
}
