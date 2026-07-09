import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PROPERTY_TYPE_LABELS, PIPELINE_STAGE_LABELS, type PropertyType, type PipelineStage } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EditPropertyButton } from '@/components/properties/EditPropertyButton';
import { PropertyStatusButton } from '@/components/properties/PropertyStatusButton';
import { PropertyImageGallery } from '@/components/properties/PropertyImageGallery';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';
import { MapPin, DollarSign, ArrowLeft, Building2, Calendar, User2 } from 'lucide-react';
import Link from 'next/link';

const statusConfig = {
  available: { label: 'Available', variant: 'success' as const },
  reserved: { label: 'Reserved', variant: 'warning' as const },
  sold: { label: 'Sold', variant: 'danger' as const },
};

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();
  const canEdit = ['administrator', 'sales_manager'].includes(profile?.role ?? '');

  const { data: property } = await supabase
    .from('properties')
    .select('*')
    .eq('id', id)
    .single();

  if (!property) notFound();

  const { data: opportunities } = await supabase
    .from('opportunities')
    .select(`
      id, stage, value, stage_updated_at, created_at,
      lead:leads(id, lead_id, full_name, phone_number),
      assigned_user:users!opportunities_assigned_user_id_fkey(name)
    `)
    .eq('property_id', id)
    .order('stage_updated_at', { ascending: false });

  const { data: inspections } = await supabase
    .from('inspections')
    .select(`
      id, scheduled_date, scheduled_time, status, feedback,
      lead:leads(id, lead_id, full_name),
      agent:users!inspections_agent_id_fkey(name)
    `)
    .eq('property_id', id)
    .order('scheduled_date', { ascending: false });

  const activeOpp = opportunities?.find(o => !['closed_lost'].includes(o.stage));

  return (
    <div className="p-6 max-w-5xl">
      <RealtimeRefresher tables={['properties', 'inspections', 'opportunities']} />
      <Link href="/properties" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 mb-4 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Properties
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-mono text-gray-400 mb-1">{property.property_id}</p>
          <h1 className="text-2xl font-extrabold text-gray-900">{property.name}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Badge variant="neutral">{PROPERTY_TYPE_LABELS[property.type as PropertyType]}</Badge>
            <Badge variant={statusConfig[property.status as keyof typeof statusConfig].variant}>
              {statusConfig[property.status as keyof typeof statusConfig].label}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PropertyStatusButton propertyId={property.id} currentStatus={property.status as any} />
          {canEdit && <EditPropertyButton property={property as any} />}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Property Details</CardTitle></CardHeader>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-gray-900">{property.location}</span>
              </div>
              <div className="flex items-center gap-3">
                <DollarSign className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-gray-900 font-bold">{formatCurrency(property.price)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-gray-900">{PROPERTY_TYPE_LABELS[property.type as PropertyType]}</span>
              </div>
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-gray-500 text-xs">Listed {formatDate(property.created_at)}</span>
              </div>
            </div>
            {property.description && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-500 mb-1">Description</p>
                <p className="text-sm text-gray-700 leading-relaxed">{property.description}</p>
              </div>
            )}
          </Card>

          {/* Images */}
          <Card>
            <CardHeader><CardTitle>Photos & Videos</CardTitle></CardHeader>
            <PropertyImageGallery
              propertyId={property.id}
              images={property.images ?? []}
              videos={property.videos ?? []}
              canEdit={canEdit}
            />
          </Card>

          {/* Summary stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
              <p className="text-2xl font-extrabold text-[#1E6FFF]">{opportunities?.length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Linked Opportunities</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
              <p className="text-2xl font-extrabold text-amber-500">{inspections?.length ?? 0}</p>
              <p className="text-xs text-gray-500 mt-1">Inspections</p>
            </div>
          </div>
        </div>

        {/* Right */}
        <div className="lg:col-span-2 space-y-4">
          {/* Linked Opportunities */}
          <Card padding={false}>
            <div className="px-6 py-4 border-b border-gray-100">
              <CardTitle>Linked Opportunities</CardTitle>
            </div>
            {!opportunities || opportunities.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-gray-400">No opportunities linked to this property yet.</div>
            ) : (
              <div className="divide-y divide-gray-50">
                {opportunities.map((opp: any) => (
                  <div key={opp.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div>
                      <Link href={`/leads/${opp.lead?.id}`}
                        className="font-semibold text-gray-900 hover:text-[#1E6FFF] text-sm">
                        {opp.lead?.full_name}
                      </Link>
                      <p className="text-xs font-mono text-gray-400">{opp.lead?.lead_id}</p>
                      {opp.assigned_user && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          <User2 className="w-3 h-3 inline mr-0.5" />{opp.assigned_user.name}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <Badge variant={
                        opp.stage === 'closed_won' ? 'success'
                        : opp.stage === 'closed_lost' ? 'danger'
                        : opp.stage === 'negotiation' || opp.stage === 'payment_processing' ? 'warning'
                        : 'info'
                      }>
                        {PIPELINE_STAGE_LABELS[opp.stage as PipelineStage]}
                      </Badge>
                      {opp.value && (
                        <p className="text-xs font-bold text-emerald-600 mt-1">{formatCurrency(opp.value)}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-0.5">{formatDate(opp.stage_updated_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Inspections */}
          {inspections && inspections.length > 0 && (
            <Card padding={false}>
              <div className="px-6 py-4 border-b border-gray-100">
                <CardTitle>Inspection History</CardTitle>
              </div>
              <div className="divide-y divide-gray-50">
                {inspections.map((ins: any) => (
                  <div key={ins.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div>
                      <Link href={`/leads/${ins.lead?.id}`}
                        className="font-semibold text-gray-900 hover:text-[#1E6FFF] text-sm">
                        {ins.lead?.full_name}
                      </Link>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {formatDate(ins.scheduled_date)} at {ins.scheduled_time} · Agent: {ins.agent?.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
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
