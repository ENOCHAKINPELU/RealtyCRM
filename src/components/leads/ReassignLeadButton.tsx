'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Avatar } from '@/components/ui/Avatar';
import { UserCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface ReassignLeadButtonProps {
  leadId: string;
  currentAssigneeId?: string;
  currentAssigneeName?: string;
}

export function ReassignLeadButton({ leadId, currentAssigneeId, currentAssigneeName }: ReassignLeadButtonProps) {
  const [open, setOpen] = useState(false);
  const [agents, setAgents] = useState<{ value: string; label: string }[]>([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!open) return;
    supabase.from('users')
      .select('id, name')
      .eq('status', 'active')
      .order('name')
      .then(({ data }) => {
        setAgents(data?.map(u => ({ value: u.id, label: u.name })) ?? []);
        if (currentAssigneeId) setSelectedAgent(currentAssigneeId);
      });
  }, [open]);

  async function handleReassign() {
    if (!selectedAgent || selectedAgent === currentAssigneeId) { setOpen(false); return; }
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();

    await supabase.from('leads').update({ assigned_user_id: selectedAgent }).eq('id', leadId);

    // Update opportunity assigned user too
    await supabase.from('opportunities').update({ assigned_user_id: selectedAgent }).eq('lead_id', leadId);

    // Notify new assignee
    await supabase.from('notifications').insert({
      user_id: selectedAgent,
      event_type: 'lead_assigned',
      title: 'Lead reassigned to you',
      message: 'A lead has been reassigned to you by management.',
      payload: { lead_id: leadId },
    });

    // Notify previous assignee if exists
    if (currentAssigneeId) {
      await supabase.from('notifications').insert({
        user_id: currentAssigneeId,
        event_type: 'lead_reassigned',
        title: 'Lead reassigned',
        message: 'One of your leads has been reassigned to another agent.',
        payload: { lead_id: leadId },
      });
    }

    // Audit log
    await supabase.from('audit_logs').insert({
      user_id: user?.id,
      action: 'reassign_lead',
      entity: 'leads',
      entity_id: leadId,
      metadata: { from: currentAssigneeId, to: selectedAgent },
    });

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} leftIcon={<UserCheck className="w-4 h-4" />}>
        Reassign
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Reassign Lead">
        <div className="space-y-4">
          {currentAssigneeName && (
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <Avatar name={currentAssigneeName} size="sm" />
              <div>
                <p className="text-xs text-gray-500">Currently assigned to</p>
                <p className="text-sm font-semibold text-gray-900">{currentAssigneeName}</p>
              </div>
            </div>
          )}
          <Select
            label="Assign to"
            options={agents}
            value={selectedAgent}
            onChange={e => setSelectedAgent(e.target.value)}
            placeholder="Select agent…"
          />
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button loading={loading} onClick={handleReassign} className="flex-1">Reassign</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
