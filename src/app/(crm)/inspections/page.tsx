import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import { type InspectionStatus, type InspectionFeedback } from '@/lib/types';
import { ScheduleInspectionButton } from '@/components/inspections/ScheduleInspectionButton';
import { UpdateInspectionButton } from '@/components/inspections/UpdateInspectionButton';
import { InspectionsCalendar } from '@/components/inspections/InspectionsCalendar';
import { InspectionsViewToggle } from '@/components/inspections/InspectionsViewToggle';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';
import { CalendarCheck, MapPin, User2, TrendingUp, CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';

const statusColors: Record<InspectionStatus, 'info' | 'success' | 'warning' | 'danger'> = {
  scheduled: 'info',
  completed: 'success',
  rescheduled: 'warning',
  cancelled: 'danger',
};

const feedbackColors: Record<InspectionFeedback, 'success' | 'danger' | 'warning'> = {
  interested: 'success',
  not_interested: 'danger',
  requires_follow_up: 'warning',
};

export default async function InspectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const showCalendar = view === 'calendar';

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();
  const isExecutive = profile?.role === 'sales_executive';

  let query = supabase
    .from('inspections')
    .select(`
      id, scheduled_date, scheduled_time, status, feedback, feedback_notes, created_at,
      lead:leads(id, lead_id, full_name, phone_number),
      property:properties(name, location, price),
      agent:users!inspections_agent_id_fkey(id, name)
    `)
    .order('scheduled_date', { ascending: false });

  if (isExecutive) query = query.eq('agent_id', user!.id);

  const { data: inspections } = await query;

  const today = new Date().toISOString().split('T')[0];
  const upcoming = inspections?.filter(i => i.status === 'scheduled' && i.scheduled_date >= today) ?? [];
  const past = inspections?.filter(i => i.status !== 'scheduled' || i.scheduled_date < today) ?? [];
  const completed = inspections?.filter(i => i.status === 'completed') ?? [];
  const interested = inspections?.filter(i => i.feedback === 'interested') ?? [];
  const cancelled = inspections?.filter(i => i.status === 'cancelled') ?? [];
  const convRate = completed.length > 0 ? Math.round((interested.length / completed.length) * 100) : 0;

  return (
    <div className="p-6">
      <RealtimeRefresher tables={['inspections']} />
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Site Inspections</h1>
          <p className="text-sm text-gray-500">{upcoming.length} upcoming · {inspections?.length ?? 0} total</p>
        </div>
        <div className="flex items-center gap-2">
          <InspectionsViewToggle current={showCalendar ? 'calendar' : 'list'} />
          <ScheduleInspectionButton />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-3">
          <CalendarCheck className="w-5 h-5 text-[#1E6FFF]" />
          <div>
            <p className="text-xl font-extrabold text-gray-900">{upcoming.length}</p>
            <p className="text-xs text-gray-500">Upcoming</p>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          <div>
            <p className="text-xl font-extrabold text-gray-900">{completed.length}</p>
            <p className="text-xs text-gray-500">Completed</p>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-3">
          <TrendingUp className="w-5 h-5 text-violet-500" />
          <div>
            <p className="text-xl font-extrabold text-gray-900">{convRate}%</p>
            <p className="text-xs text-gray-500">Interest Rate</p>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-3">
          <XCircle className="w-5 h-5 text-red-400" />
          <div>
            <p className="text-xl font-extrabold text-gray-900">{cancelled.length}</p>
            <p className="text-xs text-gray-500">Cancelled</p>
          </div>
        </div>
      </div>

      {showCalendar ? (
        /* Calendar view */
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <InspectionsCalendar inspections={(inspections ?? []).map(i => ({
            id: i.id,
            scheduled_date: i.scheduled_date,
            scheduled_time: i.scheduled_time,
            status: i.status,
            lead: i.lead ? { id: (i.lead as any).id, full_name: (i.lead as any).full_name } : null,
            property: i.property ? { name: (i.property as any).name } : null,
            agent: i.agent ? { name: (i.agent as any).name } : null,
          }))} />
        </div>
      ) : (
        /* List view */
        <>
          {upcoming.length > 0 && (
            <section className="mb-8">
              <div className="flex items-center gap-2 mb-3">
                <CalendarCheck className="w-4 h-4 text-[#1E6FFF]" />
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">Upcoming</h2>
              </div>
              <InspectionGrid inspections={upcoming} />
            </section>
          )}

          {past.length > 0 && (
            <section>
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono mb-3">Past Inspections</h2>
              <InspectionGrid inspections={past} />
            </section>
          )}

          {inspections?.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              No inspections scheduled yet.
            </div>
          )}
        </>
      )}
    </div>
  );
}

function InspectionGrid({ inspections }: { inspections: any[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {inspections.map((inspection) => (
        <div key={inspection.id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-start justify-between mb-3">
            <div>
              <Link href={`/leads/${inspection.lead?.id}`} className="hover:text-[#1E6FFF]">
                <p className="font-bold text-gray-900">{inspection.lead?.full_name}</p>
              </Link>
              <p className="text-xs font-mono text-gray-400">{inspection.lead?.lead_id}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge variant={statusColors[inspection.status as InspectionStatus]}>
                {inspection.status}
              </Badge>
              {inspection.feedback && (
                <Badge variant={feedbackColors[inspection.feedback as InspectionFeedback]}>
                  {inspection.feedback.replace(/_/g, ' ')}
                </Badge>
              )}
            </div>
          </div>

          <div className="space-y-1.5 text-sm text-gray-600">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span className="truncate">{inspection.property?.name} — {inspection.property?.location}</span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              {formatDate(inspection.scheduled_date)} at {inspection.scheduled_time}
            </div>
            <div className="flex items-center gap-2">
              <User2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              {inspection.agent?.name}
            </div>
          </div>

          {inspection.status === 'scheduled' && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <UpdateInspectionButton
                inspectionId={inspection.id}
                currentDate={inspection.scheduled_date}
                currentTime={inspection.scheduled_time}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
