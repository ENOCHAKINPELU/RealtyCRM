'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Archive, ArchiveRestore } from 'lucide-react';

interface Props {
  leadId: string;
  currentStatus: 'active' | 'archived';
  size?: 'sm' | 'md';
}

export function ArchiveLeadButton({ leadId, currentStatus, size = 'sm' }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const isArchived = currentStatus === 'archived';

  async function handleConfirm() {
    setLoading(true);
    await supabase.from('leads').update({ status: isArchived ? 'active' : 'archived' }).eq('id', leadId);
    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  return (
    <>
      <Button
        variant={isArchived ? 'secondary' : 'ghost'}
        size={size}
        onClick={() => setOpen(true)}
        leftIcon={isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
      >
        {isArchived ? 'Restore' : 'Archive'}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isArchived ? 'Restore Lead' : 'Archive Lead'}
        description={isArchived
          ? 'This will move the lead back to active status.'
          : 'This will remove the lead from active views. You can restore it later.'}
      >
        <div className="flex gap-3 pt-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">Cancel</Button>
          <Button
            variant={isArchived ? 'primary' : 'danger'}
            loading={loading}
            onClick={handleConfirm}
            className="flex-1"
          >
            {isArchived ? 'Restore Lead' : 'Archive Lead'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
