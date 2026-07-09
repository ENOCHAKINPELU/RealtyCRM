import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { formatDate, formatCurrency, getBudgetLabel } from '@/lib/utils';
import {
  LEAD_SOURCE_LABELS, PROPERTY_TYPE_LABELS, PIPELINE_STAGE_LABELS,
  ACTIVITY_TYPE_LABELS, type LeadSource, type PropertyType, type PipelineStage, type ActivityType,
} from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { LeadStatusBadge } from '@/components/leads/LeadStatusBadge';
import { LogActivityButton } from '@/components/leads/LogActivityButton';
import { EditLeadButton } from '@/components/leads/EditLeadButton';
import { ReassignLeadButton } from '@/components/leads/ReassignLeadButton';
import { ArchiveLeadButton } from '@/components/leads/ArchiveLeadButton';
import { EditOpportunityButton } from '@/components/pipeline/EditOpportunityButton';
import { ScheduleInspectionButton } from '@/components/inspections/ScheduleInspectionButton';
import { CompleteActivityButton } from '@/components/follow-ups/CompleteActivityButton';
import { DeleteActivityButton } from '@/components/leads/DeleteActivityButton';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';
import { Phone, Mail, MapPin, DollarSign, Calendar, Building2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { QuickNoteButton } from '@/components/leads/QuickNoteButton';
import { LeadScoreBadge } from '@/components/leads/LeadScoreBadge';
import { StageHistoryTimeline } from '@/components/leads/StageHistoryTimeline';

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user: authUser } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', authUser!.id).single();
  const canManage = ['administrator', 'sales_manager'].includes(profile?.role ?? '');

  const [{ data: lead }, { data: stageHistory }] = await Promise.all([
    supabase
      .from('leads')
      .select(`
        *,
        assigned_user:users!leads_assigned_user_id_fkey(id, name, email, role),
        opportunity:opportunities(*, property:properties(*)),
        activities(*, assigned_user:users!activities_assigned_user_id_fkey(name)),
        inspections(*, property:properties(name, location), agent:users!inspections_agent_id_fkey(name))
      `)
      .eq('id', id)
      .single(),
    supabase
      .from('lead_stage_history')
      .select('*, changer:users!lead_stage_history_changed_by_fkey(name)')
      .eq('lead_id', id)
      .order('changed_at', { ascending: false }),
  ]);

  if (!lead) notFound();

  const stageOrder: PipelineStage[] = [
    'new_lead', 'contacted', 'interested', 'inspection_scheduled',
    'inspection_completed', 'negotiation', 'payment_processing', 'closed_won',
  ];
  const currentStage = lead.opportunity?.stage as PipelineStage ?? 'new_lead';
  const stageIdx = stageOrder.indexOf(currentStage);
  const isClosedLost = currentStage === 'closed_lost';

  const activityColors: Record<ActivityType, string> = {
    phone_call: 'bg-blue-100 text-blue-700',
    whatsapp_message: 'bg-green-100 text-green-700',
    email: 'bg-violet-100 text-violet-700',
    site_visit: 'bg-amber-100 text-amber-700',
    meeting: 'bg-cyan-100 text-cyan-700',
  };

  const sortedActivities = [...(lead.activities ?? [])].sort(
    (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="p-6 max-w-6xl">
      <RealtimeRefresher tables={['leads', 'activities', 'inspections', 'opportunities']} />
      {/* Back + Header */}
      <div className="mb-6">
        <Link href="/leads" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Leads
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-gray-400 mb-1">{lead.lead_id}</p>
            <h1 className="text-2xl font-extrabold text-gray-900">{lead.full_name}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge variant="neutral">{LEAD_SOURCE_LABELS[lead.source as LeadSource]}</Badge>
              {lead.opportunity && <LeadStatusBadge stage={lead.opportunity.stage as PipelineStage} />}
              {lead.status === 'archived' && <Badge variant="neutral">Archived</Badge>}
              {typeof lead.score === 'number' && (
                <LeadScoreBadge leadId={lead.id} score={lead.score} showRefresh={canManage} />
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <LogActivityButton leadId={lead.id} />
            <EditLeadButton lead={lead as any} />
            {canManage && (
              <ReassignLeadButton
                leadId={lead.id}
                currentAssigneeId={lead.assigned_user?.id}
                currentAssigneeName={lead.assigned_user?.name}
              />
            )}
            {canManage && (
              <ArchiveLeadButton leadId={lead.id} currentStatus={lead.status as 'active' | 'archived'} />
            )}
          </div>
        </div>
      </div>

      {/* Stage Progress */}
      {lead.opportunity && !isClosedLost && (
        <Card className="mb-6">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Pipeline Progress</p>
          <div className="flex gap-1 overflow-x-auto pb-1">
            {stageOrder.map((stage, idx) => (
              <div key={stage} className={`flex-1 min-w-[70px] py-2 px-1 rounded-lg text-center text-xs font-semibold transition-colors ${
                idx < stageIdx ? 'bg-[#1E6FFF]/10 text-[#1E6FFF]'
                  : idx === stageIdx ? 'bg-[#1E6FFF] text-white'
                  : 'bg-gray-100 text-gray-400'}`}>
                {PIPELINE_STAGE_LABELS[stage]}
              </div>
            ))}
          </div>
        </Card>
      )}
      {isClosedLost && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex items-center gap-3">
          <span className="text-2xl">❌</span>
          <div>
            <p className="font-bold text-red-800">Closed Lost</p>
            <p className="text-sm text-red-600">Reason: {lead.opportunity?.lost_reason?.replace(/_/g, ' ')}</p>
          </div>
          {lead.opportunity && <div className="ml-auto"><EditOpportunityButton opportunity={lead.opportunity as any} /></div>}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="space-y-4">
          {/* Lead Info */}
          <Card>
            <CardHeader><CardTitle>Lead Information</CardTitle></CardHeader>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                <a href={`tel:${lead.phone_number}`} className="text-gray-900 hover:text-[#1E6FFF]">{lead.phone_number}</a>
              </div>
              {lead.email_address && (
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                  <a href={`mailto:${lead.email_address}`} className="text-gray-900 hover:text-[#1E6FFF] truncate">{lead.email_address}</a>
                </div>
              )}
              {lead.preferred_location && (
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="text-gray-900">{lead.preferred_location}</span>
                </div>
              )}
              {(lead.budget_min || lead.budget_max) && (
                <div className="flex items-center gap-3">
                  <DollarSign className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="text-gray-900">{getBudgetLabel(lead.budget_min, lead.budget_max)}</span>
                </div>
              )}
              {lead.property_type && (
                <div className="flex items-center gap-3">
                  <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="text-gray-900">{PROPERTY_TYPE_LABELS[lead.property_type as PropertyType]}</span>
                </div>
              )}
              <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
                <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-gray-500 text-xs">Created {formatDate(lead.created_at)}</span>
              </div>
            </div>
          </Card>

          {/* Quick Notes */}
          <Card>
            <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
            {lead.notes && (
              <p className="text-sm text-gray-700 whitespace-pre-wrap mb-3 leading-relaxed">{lead.notes}</p>
            )}
            <QuickNoteButton leadId={lead.id} currentNotes={lead.notes} />
          </Card>

          {/* Assigned Agent */}
          <Card>
            <CardHeader><CardTitle>Assigned Agent</CardTitle></CardHeader>
            {lead.assigned_user ? (
              <div className="flex items-center gap-3">
                <Avatar name={lead.assigned_user.name} size="md" />
                <div>
                  <p className="font-semibold text-gray-900">{lead.assigned_user.name}</p>
                  <p className="text-xs text-gray-500">{lead.assigned_user.email}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-400">No agent assigned.</p>
            )}
          </Card>

          {/* Opportunity */}
          {lead.opportunity && (
            <Card>
              <CardHeader>
                <CardTitle>Opportunity</CardTitle>
                <EditOpportunityButton opportunity={lead.opportunity as any} />
              </CardHeader>
              <p className="text-2xl font-extrabold text-[#1E6FFF] mb-3">
                {lead.opportunity.value ? formatCurrency(lead.opportunity.value) : <span className="text-gray-300 text-lg">Value not set</span>}
              </p>
              {lead.opportunity.notes && (
                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                  <p className="text-xs font-semibold text-gray-500 mb-1">Notes</p>
                  <p className="text-sm text-gray-700">{lead.opportunity.notes}</p>
                </div>
              )}
              {lead.opportunity.property && (
                <div className="pt-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">Linked Property</p>
                  <p className="text-sm font-semibold text-gray-900">{lead.opportunity.property.name}</p>
                  <p className="text-xs text-gray-500">{lead.opportunity.property.location}</p>
                  <p className="text-xs font-semibold text-emerald-600 mt-1">{formatCurrency(lead.opportunity.property.price)}</p>
                </div>
              )}
            </Card>
          )}

          {/* Schedule Inspection shortcut */}
          <div className="pt-1">
            <ScheduleInspectionButton prefillLeadId={id} />
          </div>
        </div>

        {/* Right column */}
        <div className="lg:col-span-2 space-y-4">
          {/* Activities */}
          <Card padding={false}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <CardTitle>Activity Timeline</CardTitle>
              <LogActivityButton leadId={lead.id} size="sm" />
            </div>
            {sortedActivities.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm text-gray-400">No activities yet. Log the first contact.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {sortedActivities.map((activity: any) => (
                  <div key={activity.id} className="px-6 py-4 flex gap-4">
                    <div className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${activityColors[activity.type as ActivityType]}`}>
                      {ACTIVITY_TYPE_LABELS[activity.type as ActivityType][0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900">
                          {ACTIVITY_TYPE_LABELS[activity.type as ActivityType]}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant={
                            activity.status === 'completed' ? 'success'
                            : activity.status === 'overdue' ? 'danger' : 'warning'
                          }>
                            {activity.status}
                          </Badge>
                          <span className="text-xs text-gray-400">{formatDate(activity.due_date)}</span>
                          {activity.status !== 'completed' && (
                            <CompleteActivityButton activityId={activity.id} />
                          )}
                          {canManage && <DeleteActivityButton activityId={activity.id} />}
                        </div>
                      </div>
                      {activity.notes && <p className="text-sm text-gray-600 mt-1">{activity.notes}</p>}
                      <p className="text-xs text-gray-400 mt-1">By {activity.assigned_user?.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Stage History */}
          <Card padding={false}>
            <div className="px-6 py-4 border-b border-gray-100">
              <CardTitle>Stage History</CardTitle>
            </div>
            <div className="px-6 py-4">
              <StageHistoryTimeline history={stageHistory ?? []} />
            </div>
          </Card>

          {/* Inspections */}
          {lead.inspections && lead.inspections.length > 0 && (
            <Card padding={false}>
              <div className="px-6 py-4 border-b border-gray-100">
                <CardTitle>Inspections</CardTitle>
              </div>
              <div className="divide-y divide-gray-50">
                {lead.inspections.map((ins: any) => (
                  <div key={ins.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-gray-900">{ins.property?.name}</p>
                      <p className="text-sm text-gray-500">{ins.property?.location}</p>
                      <p className="text-sm text-gray-600 mt-1">{formatDate(ins.scheduled_date)} at {ins.scheduled_time}</p>
                      <p className="text-xs text-gray-400">Agent: {ins.agent?.name}</p>
                      {ins.feedback_notes && <p className="text-xs text-gray-600 mt-1 italic">"{ins.feedback_notes}"</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge variant={
                        ins.status === 'completed' ? 'success'
                        : ins.status === 'cancelled' ? 'danger'
                        : ins.status === 'rescheduled' ? 'warning' : 'info'
                      }>{ins.status}</Badge>
                      {ins.feedback && (
                        <Badge variant={ins.feedback === 'interested' ? 'success' : ins.feedback === 'not_interested' ? 'danger' : 'warning'}>
                          {ins.feedback.replace(/_/g, ' ')}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
