'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

interface LeadScoreBadgeProps {
  leadId: string;
  score: number;
  showRefresh?: boolean;
}

function scoreColor(score: number) {
  if (score >= 67) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (score >= 34) return 'bg-amber-100 text-amber-700 border-amber-200';
  return 'bg-red-100 text-red-700 border-red-200';
}

function scoreLabel(score: number) {
  if (score >= 67) return 'Hot';
  if (score >= 34) return 'Warm';
  return 'Cold';
}

export function LeadScoreBadge({ leadId, score: initialScore, showRefresh = false }: LeadScoreBadgeProps) {
  const [score, setScore] = useState(initialScore);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  async function refresh() {
    const res = await fetch('/api/leads/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId }),
    });
    const data = await res.json();
    if (res.ok) {
      setScore(data.score);
      startTransition(() => router.refresh());
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border ${scoreColor(score)}`}>
        <span className="text-[10px]">{scoreLabel(score)}</span>
        <span className="font-mono">{score}</span>
      </span>
      {showRefresh && (
        <button
          onClick={refresh}
          disabled={pending}
          title="Recompute score"
          className="p-1 rounded text-gray-400 hover:text-gray-700 transition-colors disabled:opacity-40"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${pending ? 'animate-spin' : ''}`} />
        </button>
      )}
    </div>
  );
}
