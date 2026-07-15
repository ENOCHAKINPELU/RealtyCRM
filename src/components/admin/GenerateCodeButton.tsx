'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { KeyRound, Copy, Check } from 'lucide-react';

export function GenerateCodeButton({ companyId, hasPending }: { companyId: string; hasPending: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  async function handleGenerate() {
    setLoading(true);
    setError('');
    const res = await fetch(`/api/admin/companies/${companyId}/generate-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ extendsDays: 30 }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || 'Failed to generate code');
      return;
    }
    setCode(data.code);
    router.refresh();
  }

  function copyCode() {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (code) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
        <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-2">
          Code generated — share this with the company (WhatsApp/email)
        </p>
        <div className="flex items-center gap-2">
          <code className="flex-1 bg-white border border-emerald-200 rounded-lg px-3 py-2 font-mono text-lg font-bold text-gray-900 tracking-widest">
            {code}
          </code>
          <Button variant="outline" size="sm" onClick={copyCode} leftIcon={copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="text-xs text-emerald-700 mt-2">Extends access by 30 days once redeemed.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button onClick={handleGenerate} loading={loading} disabled={hasPending} leftIcon={<KeyRound className="w-4 h-4" />}>
        {hasPending ? 'Code already pending' : 'Generate access code'}
      </Button>
      {hasPending && (
        <p className="text-xs text-gray-500">This company already has an unredeemed code. Only one can be pending at a time.</p>
      )}
    </div>
  );
}
