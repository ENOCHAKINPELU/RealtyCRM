'use client';

import { useRouter, usePathname } from 'next/navigation';
import { LayoutGrid, Calendar } from 'lucide-react';

interface InspectionsViewToggleProps {
  current: 'list' | 'calendar';
}

export function InspectionsViewToggle({ current }: InspectionsViewToggleProps) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="flex items-center bg-gray-100 rounded-lg p-0.5 gap-0.5">
      <button
        onClick={() => router.push(pathname)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
          current === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
        }`}
        title="List view"
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        List
      </button>
      <button
        onClick={() => router.push(`${pathname}?view=calendar`)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
          current === 'calendar' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
        }`}
        title="Calendar view"
      >
        <Calendar className="w-3.5 h-3.5" />
        Calendar
      </button>
    </div>
  );
}
