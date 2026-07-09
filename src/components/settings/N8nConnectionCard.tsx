'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, PlugZap, TriangleAlert, WifiOff } from 'lucide-react';

interface N8nConnectionCardProps {
  initialN8nUrl?: string;
}

export function N8nConnectionCard({ initialN8nUrl = '' }: N8nConnectionCardProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'connected' | 'disconnected' | 'unconfigured'>
    (initialN8nUrl ? 'idle' : 'unconfigured');
  const [message, setMessage] = useState<string>(
    initialN8nUrl
      ? 'Ready to validate the connection.'
      : 'Add your n8n base URL to the environment and restart the app to enable automation.'
  );

  async function testConnection() {
    setStatus('loading');
    setMessage('Checking your n8n health endpoint…');

    try {
      const response = await fetch('/api/n8n/health');
      const data = await response.json();

      if (data.connected) {
        setStatus('connected');
        setMessage(data.message ?? 'n8n is reachable.');
      } else if (!data.configured) {
        setStatus('unconfigured');
        setMessage(data.message ?? 'n8n is not configured yet.');
      } else {
        setStatus('disconnected');
        setMessage(data.message ?? 'n8n is configured but not reachable.');
      }
    } catch {
      setStatus('disconnected');
      setMessage('The connection test failed. Check the URL and network access.');
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1E6FFF]">Automation</p>
          <h2 className="mt-1 text-lg font-semibold text-gray-900">n8n connection</h2>
          <p className="mt-2 text-sm text-gray-600">
            Connect your n8n instance to trigger lead and inspection workflows automatically.
          </p>
        </div>
        <div className="rounded-full border border-gray-200 bg-gray-50 p-2 text-[#1E6FFF]">
          <PlugZap className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
        <div className="flex items-center gap-2">
          {status === 'connected' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          {status === 'disconnected' && <TriangleAlert className="h-4 w-4 text-amber-600" />}
          {status === 'unconfigured' && <WifiOff className="h-4 w-4 text-gray-500" />}
          {status === 'loading' && <Loader2 className="h-4 w-4 animate-spin text-[#1E6FFF]" />}
          <span className="font-medium">{message}</span>
        </div>

        <div className="mt-4 space-y-2 text-xs text-gray-600">
          <p>1. Set <span className="font-mono text-gray-800">N8N_WEBHOOK_BASE_URL</span> to your n8n instance URL.</p>
          <p>2. Optionally set <span className="font-mono text-gray-800">N8N_WEBHOOK_SECRET</span> if your webhook requires a shared secret.</p>
          <p>3. Restart the app, then test the connection below.</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={testConnection}
          disabled={status === 'loading'}
          className="inline-flex items-center rounded-lg bg-[#1E6FFF] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1859c7] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'loading' ? 'Checking…' : 'Test connection'}
        </button>
        {initialN8nUrl ? (
          <span className="text-sm text-gray-500">Configured base URL: <span className="font-mono text-gray-700">{initialN8nUrl}</span></span>
        ) : (
          <span className="text-sm text-gray-500">No base URL is configured yet.</span>
        )}
      </div>
    </div>
  );
}
