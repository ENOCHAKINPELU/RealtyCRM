'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { KeyRound } from 'lucide-react';

export function RedeemCodeForm() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const res = await fetch('/api/access-codes/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.trim() }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error || 'Invalid or already-used code');
      setLoading(false);
      return;
    }

    router.push('/dashboard');
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}
      <Input
        label="Access code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Enter the code you were given"
        required
        leftAddon={<KeyRound className="w-4 h-4" />}
      />
      <Button type="submit" className="w-full" loading={loading}>
        Unlock my account
      </Button>
    </form>
  );
}
