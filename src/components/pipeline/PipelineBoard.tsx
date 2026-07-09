'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  PIPELINE_STAGES, PIPELINE_STAGE_LABELS,
  type PipelineStage,
} from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Building2, DollarSign, Search, Filter, AlertTriangle } from 'lucide-react';
import { OpportunitySidebar } from './OpportunitySidebar';

const stageColors: Record<PipelineStage, string> = {
  new_lead: 'border-gray-300 bg-gray-50',
  contacted: 'border-blue-300 bg-blue-50',
  interested: 'border-violet-300 bg-violet-50',
  inspection_scheduled: 'border-amber-300 bg-amber-50',
  inspection_completed: 'border-amber-300 bg-amber-50',
  negotiation: 'border-orange-300 bg-orange-50',
  payment_processing: 'border-emerald-300 bg-emerald-50',
  closed_won: 'border-emerald-500 bg-emerald-50',
  closed_lost: 'border-red-300 bg-red-50',
};

const stageHeaderColors: Record<PipelineStage, string> = {
  new_lead: 'bg-gray-500',
  contacted: 'bg-blue-500',
  interested: 'bg-violet-500',
  inspection_scheduled: 'bg-amber-500',
  inspection_completed: 'bg-amber-600',
  negotiation: 'bg-orange-500',
  payment_processing: 'bg-emerald-500',
  closed_won: 'bg-emerald-600',
  closed_lost: 'bg-red-500',
};

interface Agent { id: string; name: string }

interface PipelineBoardProps {
  grouped: Record<PipelineStage, any[] | null>;
  stageTotals: Record<PipelineStage, number>;
  agents?: Agent[];
}

export function PipelineBoard({ grouped, stageTotals, agents = [] }: PipelineBoardProps) {
  const [selectedOppId, setSelectedOppId] = useState<string | null>(null);
  const [filterAgent, setFilterAgent] = useState('');
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const filteredGrouped = useMemo(() => {
    const result: Record<PipelineStage, any[]> = {} as any;
    PIPELINE_STAGES.forEach(stage => {
      let opps = grouped[stage] ?? [];
      if (filterAgent) {
        opps = opps.filter((o: any) => o.lead?.assigned_user_id === filterAgent);
      }
      if (search) {
        const q = search.toLowerCase();
        opps = opps.filter((o: any) =>
          o.lead?.full_name?.toLowerCase().includes(q) ||
          o.lead?.lead_id?.toLowerCase().includes(q) ||
          o.property?.name?.toLowerCase().includes(q)
        );
      }
      result[stage] = opps;
    });
    return result;
  }, [grouped, filterAgent, search]);

  const filteredStageTotals = useMemo(() => {
    const result: Record<PipelineStage, number> = {} as any;
    PIPELINE_STAGES.forEach(stage => {
      result[stage] = filteredGrouped[stage].reduce((sum: number, o: any) => sum + (o.value || 0), 0);
    });
    return result;
  }, [filteredGrouped]);

  const activeFilterCount = [filterAgent, search].filter(Boolean).length;

  return (
    <>
      {/* Filter bar */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search leads, properties…"
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {agents.length > 0 && (
          <select
            value={filterAgent}
            onChange={e => setFilterAgent(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none"
          >
            <option value="">All Agents</option>
            {agents.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        )}

        {activeFilterCount > 0 && (
          <button
            onClick={() => { setFilterAgent(''); setSearch(''); }}
            className="text-xs font-semibold text-red-500 hover:text-red-700 flex items-center gap-1"
          >
            <Filter className="w-3.5 h-3.5" />
            Clear ({activeFilterCount})
          </button>
        )}
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 kanban-scroll flex-1">
        {PIPELINE_STAGES.map(stage => {
          const opps = filteredGrouped[stage] || [];
          return (
            <div key={stage} className="shrink-0 w-[260px] flex flex-col">
              {/* Column header */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${stageHeaderColors[stage]}`} />
                  <span className="text-xs font-bold text-gray-700 truncate">{PIPELINE_STAGE_LABELS[stage]}</span>
                </div>
                <span className="text-xs text-gray-400 bg-gray-100 rounded px-1.5 py-0.5 font-mono">{opps.length}</span>
              </div>
              {filteredStageTotals[stage] > 0 && (
                <p className="text-xs text-gray-400 mb-2 font-mono">{formatCurrency(filteredStageTotals[stage])}</p>
              )}

              {/* Cards */}
              <div className="flex flex-col gap-2 flex-1 min-h-[100px]">
                {opps.map((opp: any) => (
                  <div
                    key={opp.id}
                    className={`bg-white border rounded-xl p-3 shadow-sm hover:shadow-md transition-all cursor-pointer ${stageColors[stage]} ${selectedOppId === opp.id ? 'ring-2 ring-[#1E6FFF]' : ''}`}
                    onClick={() => setSelectedOppId(opp.id)}
                  >
                    <Link
                      href={`/leads/${opp.lead?.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="block"
                    >
                      <p className="font-bold text-sm text-gray-900 leading-tight hover:text-[#1E6FFF]">
                        {opp.lead?.full_name}
                      </p>
                    </Link>
                    <p className="text-xs font-mono text-gray-400 mb-2">{opp.lead?.lead_id}</p>

                    {opp.property && (
                      <div className="flex items-center gap-1 text-xs text-gray-600 mb-1">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{opp.property.name}</span>
                      </div>
                    )}
                    {opp.value && (
                      <div className="flex items-center gap-1 text-xs text-emerald-700 font-semibold mb-1">
                        <DollarSign className="w-3 h-3" />
                        {formatCurrency(opp.value)}
                      </div>
                    )}
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-gray-400">{formatDate(opp.stage_updated_at)}</span>
                        {opp.stage_updated_at && (() => {
                          const daysSinceMove = Math.floor((Date.now() - new Date(opp.stage_updated_at).getTime()) / 86400000);
                          if (daysSinceMove >= 7 && !['closed_won', 'closed_lost'].includes(opp.stage)) {
                            return (
                              <span title={`Stalled for ${daysSinceMove} days`}>
                                <AlertTriangle className="w-3 h-3 text-amber-500" />
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      <button
                        className="text-xs text-[#1E6FFF] font-semibold hover:underline"
                        onClick={(e) => { e.stopPropagation(); setSelectedOppId(opp.id); }}
                      >
                        Details →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <OpportunitySidebar
        oppId={selectedOppId}
        onClose={() => setSelectedOppId(null)}
      />
    </>
  );
}
