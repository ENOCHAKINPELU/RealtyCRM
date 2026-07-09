import { Badge } from '@/components/ui/Badge';
import type { PipelineStage } from '@/lib/types';

const stageConfig: Record<PipelineStage, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  new_lead: { label: 'New Lead', variant: 'neutral' },
  contacted: { label: 'Contacted', variant: 'info' },
  interested: { label: 'Interested', variant: 'default' },
  inspection_scheduled: { label: 'Inspection Sched.', variant: 'warning' },
  inspection_completed: { label: 'Inspection Done', variant: 'warning' },
  negotiation: { label: 'Negotiation', variant: 'warning' },
  payment_processing: { label: 'Payment', variant: 'success' },
  closed_won: { label: 'Closed Won', variant: 'success' },
  closed_lost: { label: 'Closed Lost', variant: 'danger' },
};

export function LeadStatusBadge({ stage }: { stage: PipelineStage }) {
  const config = stageConfig[stage];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
