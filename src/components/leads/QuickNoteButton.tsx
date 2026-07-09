'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { StickyNote, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface QuickNoteButtonProps {
  leadId: string;
  currentNotes?: string | null;
}

export function QuickNoteButton({ leadId, currentNotes }: QuickNoteButtonProps) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(currentNotes ?? '');
  const [saving, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const router = useRouter();

  async function save() {
    const supabase = createClient();
    await supabase.from('leads').update({ notes }).eq('id', leadId);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    startTransition(() => router.refresh());
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 border border-dashed border-gray-300 rounded-lg px-3 py-2 hover:border-gray-400 transition-colors w-full"
      >
        <StickyNote className="w-3.5 h-3.5" />
        {currentNotes ? 'Edit note' : 'Add quick note…'}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <textarea
        value={notes}
        onChange={e => setNotes(e.target.value)}
        placeholder="Add a note about this lead…"
        autoFocus
        rows={4}
        className="w-full text-sm border border-gray-200 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
      />
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={save} disabled={saving} leftIcon={<Save className="w-3.5 h-3.5" />}>
          {saved ? 'Saved!' : 'Save Note'}
        </Button>
        <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
