'use client';

import { useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, WifiOff } from 'lucide-react';

interface RetryWorkflowButtonProps {
  workflowId: string;
  logId?: string;
  leadId?: string;
  size?: 'sm' | 'default';
}

type State = 'idle' | 'loading' | 'ok' | 'err' | 'unconfigured';

export function RetryWorkflowButton({ workflowId, logId, leadId, size = 'sm' }: RetryWorkflowButtonProps) {
  const [state, setState] = useState<State>('idle');

  async function retry() {
    setState('loading');
    try {
      const res = await fetch('/api/n8n/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowId, logId, leadId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState('err');
      } else if (data.configured === false) {
        setState('unconfigured');
      } else {
        setState(data.ok ? 'ok' : 'err');
      }
    } catch {
      setState('err');
    }
    setTimeout(() => setState('idle'), 4000);
  }

  if (state === 'ok') return (
    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
      <CheckCircle2 className="w-3.5 h-3.5" /> Triggered
    </span>
  );
  if (state === 'err') return (
    <span className="inline-flex items-center gap-1 text-xs text-red-600 font-semibold">
      <AlertCircle className="w-3.5 h-3.5" /> Failed
    </span>
  );
  if (state === 'unconfigured') return (
    <span className="inline-flex items-center gap-1 text-xs text-gray-400 font-semibold" title="Set N8N_WEBHOOK_BASE_URL in .env.local to enable">
      <WifiOff className="w-3.5 h-3.5" /> n8n not connected
    </span>
  );

  return (
    <button
      onClick={retry}
      disabled={state === 'loading'}
      className={`inline-flex items-center gap-1.5 font-semibold rounded-lg border border-gray-200 bg-white hover:bg-gray-50 transition-colors disabled:opacity-50 ${
        size === 'sm' ? 'text-xs px-2.5 py-1.5' : 'text-sm px-3 py-2'
      }`}
    >
      <RefreshCw className={`w-3.5 h-3.5 ${state === 'loading' ? 'animate-spin' : 'text-gray-500'}`} />
      {state === 'loading' ? 'Triggering…' : 'Trigger'}
    </button>
  );
}
