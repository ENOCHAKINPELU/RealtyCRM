import { PIPELINE_STAGE_LABELS, type PipelineStage } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { ArrowRight, GitBranch } from 'lucide-react';

interface StageEvent {
  id: string;
  from_stage: string | null;
  to_stage: string;
  changed_by: string | null;
  changed_at: string;
  notes: string | null;
  changer?: { name: string } | null;
}

interface StageHistoryTimelineProps {
  history: StageEvent[];
}

const stageColors: Record<string, string> = {
  new_lead: 'bg-gray-100 text-gray-600 border-gray-200',
  contacted: 'bg-blue-50 text-blue-700 border-blue-200',
  interested: 'bg-violet-50 text-violet-700 border-violet-200',
  inspection_scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  inspection_completed: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  negotiation: 'bg-orange-50 text-orange-700 border-orange-200',
  payment_processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  closed_won: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed_lost: 'bg-red-50 text-red-700 border-red-200',
};

function StageChip({ stage }: { stage: string | null }) {
  if (!stage) return <span className="text-xs text-gray-400 italic">—</span>;
  const label = PIPELINE_STAGE_LABELS[stage as PipelineStage] ?? stage;
  const color = stageColors[stage] ?? 'bg-gray-100 text-gray-600 border-gray-200';
  return (
    <span className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${color}`}>
      {label}
    </span>
  );
}

export function StageHistoryTimeline({ history }: StageHistoryTimelineProps) {
  if (history.length === 0) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <GitBranch className="w-8 h-8 text-gray-200 mx-auto mb-2" />
          <p className="text-sm text-gray-400">No stage transitions recorded yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative pl-6">
      {/* Vertical line */}
      <div className="absolute left-2 top-2 bottom-2 w-px bg-gray-100" />
      <div className="space-y-4">
        {history.map((event, idx) => (
          <div key={event.id} className="relative">
            {/* Dot */}
            <div className={`absolute -left-6 top-1.5 w-3 h-3 rounded-full border-2 ${
              idx === 0 ? 'bg-[#1E6FFF] border-[#1E6FFF]' : 'bg-white border-gray-300'
            }`} />
            <div className="bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <StageChip stage={event.from_stage} />
                <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                <StageChip stage={event.to_stage} />
              </div>
              <div className="flex items-center justify-between flex-wrap gap-1">
                <p className="text-xs text-gray-500">
                  {event.changer?.name ? `by ${event.changer.name}` : 'System'}
                </p>
                <p className="text-xs font-mono text-gray-400">{formatDate(event.changed_at)}</p>
              </div>
              {event.notes && (
                <p className="text-xs text-gray-600 mt-1.5 italic">"{event.notes}"</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
