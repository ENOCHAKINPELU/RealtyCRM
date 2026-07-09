'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  PIPELINE_STAGES, PIPELINE_STAGE_LABELS, LOST_REASON_LABELS,
  ACTIVITY_TYPE_LABELS, type PipelineStage, type LostReason,
} from '@/lib/types';
import { formatCurrency, formatDate, timeAgo } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Avatar } from '@/components/ui/Avatar';
import { X, Phone, MapPin, Building2, DollarSign, ChevronRight, ExternalLink } from 'lucide-react';
import Link from 'next/link';

interface OpportunitySidebarProps {
  oppId: string | null;
  onClose: () => void;
}

export function OpportunitySidebar({ oppId, onClose }: OpportunitySidebarProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [movingStage, setMovingStage] = useState<PipelineStage | null>(null);
  const [lostReason, setLostReason] = useState<LostReason>('other');
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!oppId) { setData(null); return; }
    setLoading(true);
    supabase
      .from('opportunities')
      .select(`
        *,
        lead:leads(
          id, lead_id, full_name, phone_number, email_address, preferred_location, status,
          assigned_user:users!leads_assigned_user_id_fkey(name, email)
        ),
        property:properties(name, location, price, status),
        activities:activities(
          id, type, status, due_date, notes, created_at,
          assigned_user:users!activities_assigned_user_id_fkey(name)
        )
      `)
      .eq('id', oppId)
      .single()
      .then(({ data: opp }) => {
        if (opp) {
          opp.activities = [...(opp.activities ?? [])].sort(
            (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
          setData(opp);
        }
        setLoading(false);
      });
  }, [oppId]);

  async function moveStage() {
    if (!data || !movingStage) return;
    setSaving(true);
    await supabase.from('opportunities').update({
      stage: movingStage,
      ...(movingStage === 'closed_lost' ? { lost_reason: lostReason } : {}),
    }).eq('id', data.id);

    // Auto-update property status on critical stage transitions
    if (data.property_id) {
      if (movingStage === 'payment_processing') {
        await supabase.from('properties').update({ status: 'reserved' }).eq('id', data.property_id);
      } else if (movingStage === 'closed_won') {
        await supabase.from('properties').update({ status: 'sold' }).eq('id', data.property_id);
      }
    }

    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('audit_logs').insert({
      user_id: user?.id,
      action: 'move_stage',
      entity: 'opportunities',
      entity_id: data.id,
      metadata: { from: data.stage, to: movingStage },
    });
    setSaving(false);
    setMovingStage(null);
    router.refresh();
    onClose();
  }

  const stageOptions = PIPELINE_STAGES
    .filter(s => s !== data?.stage)
    .map(s => ({ value: s, label: PIPELINE_STAGE_LABELS[s] }));

  const lostOptions = Object.entries(LOST_REASON_LABELS).map(([v, l]) => ({ value: v, label: l }));

  const isOpen = !!oppId;

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div className={`fixed top-0 right-0 h-full w-[420px] max-w-full bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h2 className="text-base font-bold text-gray-900">Opportunity Detail</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center h-40">
              <div className="w-6 h-6 border-2 border-[#1E6FFF] border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {!loading && data && (
            <div className="p-5 space-y-5">
              {/* Lead */}
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="text-xs font-mono text-gray-400">{data.lead?.lead_id}</p>
                    <h3 className="text-lg font-extrabold text-gray-900">{data.lead?.full_name}</h3>
                  </div>
                  <Link href={`/leads/${data.lead?.id}`} onClick={onClose}
                    className="flex items-center gap-1 text-xs text-[#1E6FFF] font-semibold hover:underline shrink-0">
                    View lead <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="space-y-1.5 text-sm">
                  {data.lead?.phone_number && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      <a href={`tel:${data.lead.phone_number}`} className="hover:text-[#1E6FFF]">{data.lead.phone_number}</a>
                    </div>
                  )}
                  {data.lead?.preferred_location && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      {data.lead.preferred_location}
                    </div>
                  )}
                </div>
                {data.lead?.assigned_user && (
                  <div className="flex items-center gap-2 mt-3">
                    <Avatar name={data.lead.assigned_user.name} size="xs" />
                    <span className="text-xs text-gray-500">{data.lead.assigned_user.name}</span>
                  </div>
                )}
              </div>

              {/* Stage */}
              <div className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Current Stage</p>
                  <Badge variant={
                    data.stage === 'closed_won' ? 'success'
                    : data.stage === 'closed_lost' ? 'danger'
                    : data.stage === 'negotiation' || data.stage === 'payment_processing' ? 'warning'
                    : 'info'
                  }>{PIPELINE_STAGE_LABELS[data.stage as PipelineStage]}</Badge>
                </div>
                {data.value && (
                  <p className="text-xl font-extrabold text-[#1E6FFF] mt-2">{formatCurrency(data.value)}</p>
                )}
                {data.notes && (
                  <p className="text-xs text-gray-600 mt-2 leading-relaxed">{data.notes}</p>
                )}
                {data.stage_updated_at && (
                  <p className="text-xs text-gray-400 mt-2">Updated {timeAgo(data.stage_updated_at)}</p>
                )}
              </div>

              {/* Property */}
              {data.property && (
                <div className="flex items-center gap-3 bg-emerald-50 rounded-xl p-4">
                  <Building2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{data.property.name}</p>
                    <p className="text-xs text-gray-500">{data.property.location}</p>
                    <p className="text-xs font-semibold text-emerald-600 mt-0.5">
                      {formatCurrency(data.property.price)} · {data.property.status}
                    </p>
                  </div>
                </div>
              )}

              {/* Move Stage */}
              {data.stage !== 'closed_won' && data.stage !== 'closed_lost' && (
                <div className="border border-gray-200 rounded-xl p-4">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-widest mb-3">Move Stage</p>
                  {movingStage === null ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {stageOptions.slice(0, 4).map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => setMovingStage(opt.value as PipelineStage)}
                          className="text-xs font-semibold text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-[#1E6FFF] hover:text-[#1E6FFF] transition-colors flex items-center justify-between gap-1"
                        >
                          {opt.label}
                          <ChevronRight className="w-3 h-3 opacity-40" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-gray-900">
                        Move to: <span className="text-[#1E6FFF]">{PIPELINE_STAGE_LABELS[movingStage]}</span>
                      </p>
                      {movingStage === 'closed_lost' && (
                        <Select
                          label="Lost Reason"
                          required
                          options={lostOptions}
                          value={lostReason}
                          onChange={e => setLostReason(e.target.value as LostReason)}
                        />
                      )}
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setMovingStage(null)} className="flex-1">Back</Button>
                        <Button size="sm" loading={saving} onClick={moveStage} className="flex-1">Confirm Move</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Recent Activities */}
              {data.activities && data.activities.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Recent Activity</p>
                  <div className="space-y-2">
                    {data.activities.slice(0, 4).map((act: any) => (
                      <div key={act.id} className="flex items-start gap-3 py-2 border-b border-gray-100 last:border-0">
                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-[#1E6FFF] shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-gray-900">
                              {ACTIVITY_TYPE_LABELS[act.type as keyof typeof ACTIVITY_TYPE_LABELS]}
                            </p>
                            <Badge variant={act.status === 'completed' ? 'success' : act.status === 'overdue' ? 'danger' : 'warning'}>
                              {act.status}
                            </Badge>
                          </div>
                          {act.notes && <p className="text-xs text-gray-500 mt-0.5 truncate">{act.notes}</p>}
                          <p className="text-xs text-gray-400 mt-0.5">{formatDate(act.due_date)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {data && (
          <div className="border-t border-gray-200 px-5 py-3">
            <Link href={`/leads/${data.lead?.id}`} onClick={onClose}>
              <Button variant="secondary" className="w-full">View Full Lead Profile</Button>
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
