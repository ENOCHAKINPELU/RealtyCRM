'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { createClient } from '@/lib/supabase/client';

interface UpdateInspectionButtonProps {
  inspectionId: string;
  currentDate?: string;
  currentTime?: string;
}

const statusOptions = [
  { value: 'completed', label: 'Mark Completed' },
  { value: 'rescheduled', label: 'Reschedule' },
  { value: 'cancelled', label: 'Cancel' },
];

const feedbackOptions = [
  { value: 'interested', label: 'Interested' },
  { value: 'not_interested', label: 'Not Interested' },
  { value: 'requires_follow_up', label: 'Requires Follow-Up' },
];

export function UpdateInspectionButton({ inspectionId, currentDate, currentTime }: UpdateInspectionButtonProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('completed');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const newStatus = form.get('status') as string;
    const feedback = form.get('feedback') as string;
    const feedbackNotes = form.get('feedback_notes') as string;
    const newDate = form.get('new_date') as string;
    const newTime = form.get('new_time') as string;

    const update: Record<string, string | null> = { status: newStatus };
    if (feedback) {
      update.feedback = feedback;
      update.feedback_notes = feedbackNotes || null;
    }
    if (newStatus === 'rescheduled' && newDate) {
      update.scheduled_date = newDate;
      if (newTime) update.scheduled_time = newTime;
    }

    const { data: inspection } = await supabase
      .from('inspections')
      .update(update)
      .eq('id', inspectionId)
      .select('lead_id')
      .single();

    if (newStatus === 'completed' && inspection?.lead_id) {
      await supabase.from('opportunities')
        .update({ stage: 'inspection_completed' })
        .eq('lead_id', inspection.lead_id);

      // TODO: n8n W4 post-inspection workflow will be enabled in v2.0
    }

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="w-full">
        Update Status
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Update Inspection">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            name="status"
            label="New Status"
            required
            options={statusOptions}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          />

          {status === 'completed' && (
            <>
              <Select name="feedback" label="Prospect Feedback" required options={feedbackOptions} placeholder="Select feedback…" />
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-gray-700">Feedback Notes</label>
                <textarea name="feedback_notes" rows={3}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="What did the prospect say?" />
              </div>
            </>
          )}

          {status === 'rescheduled' && (
            <div className="grid grid-cols-2 gap-4">
              <Input
                name="new_date" label="New Date" type="date" required
                defaultValue={currentDate ?? ''}
              />
              <Input
                name="new_time" label="New Time" type="time"
                defaultValue={currentTime ?? ''}
              />
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">
              {status === 'rescheduled' ? 'Reschedule' : status === 'cancelled' ? 'Cancel Inspection' : 'Mark Completed'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
