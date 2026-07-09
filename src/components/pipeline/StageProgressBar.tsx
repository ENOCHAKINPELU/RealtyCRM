import { PIPELINE_STAGE_LABELS, PIPELINE_STAGES, type PipelineStage } from '@/lib/types';

type ActiveStage = Exclude<PipelineStage, 'closed_lost'>;

export function StageProgressBar({ currentStage }: { currentStage: PipelineStage }) {
  const activeStages = PIPELINE_STAGES.filter((s): s is ActiveStage => s !== 'closed_lost');
  const idx = activeStages.indexOf(currentStage as ActiveStage);

  return (
    <div className="flex gap-1">
      {activeStages.map((stage, i) => (
        <div
          key={stage}
          className={`h-1.5 flex-1 rounded-full transition-colors ${
            i <= idx ? 'bg-[#1E6FFF]' : 'bg-gray-200'
          }`}
          title={PIPELINE_STAGE_LABELS[stage]}
        />
      ))}
    </div>
  );
}
