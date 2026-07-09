'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { PropertyStatus } from '@/lib/types';

const STATUS_CYCLE: PropertyStatus[] = ['available', 'reserved', 'sold'];

const statusStyles: Record<PropertyStatus, string> = {
  available: 'bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200',
  reserved: 'bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200',
  sold: 'bg-red-100 text-red-700 border-red-200 hover:bg-red-200',
};

const STATUS_LABELS: Record<PropertyStatus, string> = {
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
};

interface PropertyStatusButtonProps {
  propertyId: string;
  currentStatus: PropertyStatus;
}

export function PropertyStatusButton({ propertyId, currentStatus }: PropertyStatusButtonProps) {
  const [status, setStatus] = useState<PropertyStatus>(currentStatus);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  async function cycle() {
    const nextIdx = (STATUS_CYCLE.indexOf(status) + 1) % STATUS_CYCLE.length;
    const nextStatus = STATUS_CYCLE[nextIdx];
    setStatus(nextStatus);

    const supabase = createClient();
    await supabase.from('properties').update({ status: nextStatus }).eq('id', propertyId);
    startTransition(() => router.refresh());
  }

  return (
    <button
      onClick={cycle}
      disabled={pending}
      title="Click to cycle status"
      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors ${statusStyles[status]} ${pending ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${status === 'available' ? 'bg-emerald-500' : status === 'reserved' ? 'bg-amber-500' : 'bg-red-500'}`} />
      {STATUS_LABELS[status]}
      {!pending && <span className="opacity-40 text-[10px] ml-0.5">↻</span>}
    </button>
  );
}
