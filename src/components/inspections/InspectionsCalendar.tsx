'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, CalendarCheck } from 'lucide-react';

interface Inspection {
  id: string;
  scheduled_date: string;
  scheduled_time: string;
  status: string;
  lead: { id: string; full_name: string } | null;
  property: { name: string } | null;
  agent: { name: string } | null;
}

interface InspectionsCalendarProps {
  inspections: Inspection[];
}

const STATUS_DOT: Record<string, string> = {
  scheduled: 'bg-blue-500',
  completed: 'bg-emerald-500',
  rescheduled: 'bg-amber-500',
  cancelled: 'bg-red-400',
};

export function InspectionsCalendar({ inspections }: InspectionsCalendarProps) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selected, setSelected] = useState<string | null>(null);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Date(year, month).toLocaleString('default', { month: 'long', year: 'numeric' });

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
  }

  function dateKey(d: number) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  const byDate: Record<string, Inspection[]> = {};
  inspections.forEach(insp => {
    const key = insp.scheduled_date;
    if (!byDate[key]) byDate[key] = [];
    byDate[key].push(insp);
  });

  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const selectedInspections = selected ? (byDate[selected] ?? []) : [];

  return (
    <div className="flex gap-6 flex-wrap lg:flex-nowrap">
      {/* Calendar */}
      <div className="flex-1 min-w-[300px]">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <ChevronLeft className="w-4 h-4 text-gray-600" />
          </button>
          <p className="text-sm font-bold text-gray-900">{monthLabel}</p>
          <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <ChevronRight className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="text-center text-[10px] font-bold text-gray-400 py-1">{d}</div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-px bg-gray-100 rounded-xl overflow-hidden border border-gray-200">
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`empty-${i}`} className="bg-gray-50 h-12" />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const key = dateKey(day);
            const hasInspections = byDate[key]?.length > 0;
            const isToday = key === todayKey;
            const isSelected = key === selected;

            return (
              <button
                key={day}
                onClick={() => setSelected(isSelected ? null : key)}
                className={`bg-white h-12 flex flex-col items-center justify-center gap-0.5 transition-colors hover:bg-blue-50 relative
                  ${isSelected ? 'bg-blue-50 ring-2 ring-inset ring-[#1E6FFF]' : ''}
                `}
              >
                <span className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full
                  ${isToday ? 'bg-[#1E6FFF] text-white' : 'text-gray-700'}
                `}>
                  {day}
                </span>
                {hasInspections && (
                  <div className="flex gap-0.5">
                    {byDate[key].slice(0, 3).map((insp, idx) => (
                      <span key={idx} className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[insp.status] ?? 'bg-gray-400'}`} />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 flex-wrap">
          {Object.entries(STATUS_DOT).map(([status, dot]) => (
            <div key={status} className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${dot}`} />
              <span className="text-[10px] text-gray-500 capitalize">{status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Selected day panel */}
      <div className="w-full lg:w-72 shrink-0">
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm h-full">
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-48 text-center px-4">
              <CalendarCheck className="w-8 h-8 text-gray-200 mb-2" />
              <p className="text-sm text-gray-400">Click a date to see inspections</p>
            </div>
          ) : selectedInspections.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center px-4">
              <p className="text-sm font-semibold text-gray-600">{selected}</p>
              <p className="text-sm text-gray-400 mt-1">No inspections on this day.</p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">{selected}</p>
                <p className="text-xs text-gray-500">{selectedInspections.length} inspection{selectedInspections.length > 1 ? 's' : ''}</p>
              </div>
              <div className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
                {selectedInspections.map(insp => (
                  <div key={insp.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <Link href={`/leads/${insp.lead?.id}`} className="font-semibold text-sm text-gray-900 hover:text-[#1E6FFF] leading-tight">
                        {insp.lead?.full_name}
                      </Link>
                      <span className="text-xs font-mono text-gray-400 shrink-0">
                        {insp.scheduled_time?.substring(0, 5)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 truncate">{insp.property?.name}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <p className="text-xs text-gray-400">{insp.agent?.name}</p>
                      <span className={`w-2 h-2 rounded-full ${STATUS_DOT[insp.status] ?? 'bg-gray-400'}`} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
