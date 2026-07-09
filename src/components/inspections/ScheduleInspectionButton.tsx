'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface Props {
  prefillLeadId?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ScheduleInspectionButton({ prefillLeadId, size }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [leads, setLeads] = useState<{ value: string; label: string }[]>([]);
  const [properties, setProperties] = useState<{ value: string; label: string }[]>([]);
  const [agents, setAgents] = useState<{ value: string; label: string }[]>([]);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!open) return;
    async function load() {
      const [{ data: ls }, { data: ps }, { data: us }] = await Promise.all([
        supabase.from('leads').select('id, full_name, lead_id').eq('status', 'active').order('full_name'),
        supabase.from('properties').select('id, name').eq('status', 'available').order('name'),
        supabase.from('users').select('id, name').eq('status', 'active').order('name'),
      ]);
      setLeads(ls?.map(l => ({ value: l.id, label: `${l.full_name} (${l.lead_id})` })) ?? []);
      setProperties(ps?.map(p => ({ value: p.id, label: p.name })) ?? []);
      setAgents(us?.map(u => ({ value: u.id, label: u.name })) ?? []);
    }
    load();
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);

    const leadId = form.get('lead_id') as string;
    const propertyId = form.get('property_id') as string;

    await supabase.from('inspections').insert({
      lead_id: leadId,
      property_id: propertyId,
      scheduled_date: form.get('scheduled_date'),
      scheduled_time: form.get('scheduled_time'),
      agent_id: form.get('agent_id'),
      status: 'scheduled',
    });

    await supabase.from('opportunities')
      .update({ stage: 'inspection_scheduled', property_id: propertyId })
      .eq('lead_id', leadId);

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  return (
    <>
      <Button size={size} onClick={() => setOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
        Schedule Inspection
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Site Inspection" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            name="lead_id" label="Lead / Prospect" required
            options={leads} placeholder="Select lead…"
            defaultValue={prefillLeadId ?? ''}
          />
          <Select name="property_id" label="Property" required options={properties} placeholder="Select property…" />
          <div className="grid grid-cols-2 gap-4">
            <Input name="scheduled_date" label="Date" type="date" required />
            <Input name="scheduled_time" label="Time" type="time" required />
          </div>
          <Select name="agent_id" label="Assigned Agent" required options={agents} placeholder="Select agent…" />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">Schedule</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
