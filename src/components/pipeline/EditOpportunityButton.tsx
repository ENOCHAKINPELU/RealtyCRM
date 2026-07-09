'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SlidersHorizontal } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  PIPELINE_STAGE_LABELS, PIPELINE_STAGES, LOST_REASON_LABELS,
  type PipelineStage, type LostReason, type Opportunity,
} from '@/lib/types';

interface EditOpportunityButtonProps {
  opportunity: Opportunity;
  size?: 'sm' | 'md';
}

export function EditOpportunityButton({ opportunity, size = 'sm' }: EditOpportunityButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<PipelineStage>(opportunity.stage);
  const [properties, setProperties] = useState<{ value: string; label: string }[]>([]);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!open) return;
    supabase.from('properties')
      .select('id, name, location, status')
      .in('status', ['available', 'reserved'])
      .order('name')
      .then(({ data }) => {
        setProperties([
          { value: '', label: 'No property linked' },
          ...(data?.map(p => ({ value: p.id, label: `${p.name} — ${p.location} (${p.status})` })) ?? []),
        ]);
      });
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const newStage = form.get('stage') as PipelineStage;
    const value = form.get('value') ? Number(form.get('value')) : null;
    const notes = form.get('notes') as string || null;
    const propertyId = form.get('property_id') as string || null;
    const lostReason = newStage === 'closed_lost' ? form.get('lost_reason') as LostReason : null;

    await supabase.from('opportunities').update({
      stage: newStage,
      value,
      notes,
      property_id: propertyId || null,
      ...(lostReason ? { lost_reason: lostReason } : {}),
    }).eq('id', opportunity.id);

    // Auto-update property status on critical stage transitions
    const linkedPropertyId = propertyId || opportunity.property_id;
    if (linkedPropertyId) {
      if (newStage === 'payment_processing') {
        await supabase.from('properties').update({ status: 'reserved' }).eq('id', linkedPropertyId);
      } else if (newStage === 'closed_won') {
        await supabase.from('properties').update({ status: 'sold' }).eq('id', linkedPropertyId);
      }
    }

    // Audit log
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('audit_logs').insert({
      user_id: user?.id,
      action: 'update_opportunity',
      entity: 'opportunities',
      entity_id: opportunity.id,
      metadata: { stage: newStage, value },
    });

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  const stageOptions = PIPELINE_STAGES.map(s => ({ value: s, label: PIPELINE_STAGE_LABELS[s] }));
  const lostOptions = Object.entries(LOST_REASON_LABELS).map(([v, l]) => ({ value: v, label: l }));

  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)} leftIcon={<SlidersHorizontal className="w-4 h-4" />}>
        Edit Opportunity
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit Opportunity" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Select
              name="stage" label="Pipeline Stage" required
              options={stageOptions}
              defaultValue={opportunity.stage}
              onChange={e => setStage(e.target.value as PipelineStage)}
            />
            <Input
              name="value" label="Opportunity Value (₦)" type="number"
              defaultValue={opportunity.value ?? ''}
              placeholder="25000000"
            />
          </div>

          {stage === 'closed_lost' && (
            <Select
              name="lost_reason" label="Lost Reason" required
              options={lostOptions}
              defaultValue={opportunity.lost_reason ?? ''}
              placeholder="Select reason…"
            />
          )}

          <Select
            name="property_id" label="Linked Property"
            options={properties}
            defaultValue={opportunity.property_id ?? ''}
          />

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Notes</label>
            <textarea
              name="notes" rows={4}
              defaultValue={opportunity.notes ?? ''}
              placeholder="Prospect feedback, negotiation notes, next steps…"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
