import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatCurrency, formatDate } from '@/lib/utils';
import { LEAD_SOURCE_LABELS, PIPELINE_STAGE_LABELS, PROPERTY_TYPE_LABELS, type LeadSource, type PipelineStage, type PropertyType } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Search, Users, Building2 } from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const q = (params.q ?? '').trim();

  if (!q) redirect('/dashboard');

  const supabase = await createClient();

  const [{ data: leads }, { data: properties }] = await Promise.all([
    supabase
      .from('leads')
      .select(`
        id, lead_id, full_name, phone_number, email_address, source, status, created_at,
        assigned_user:users!leads_assigned_user_id_fkey(name),
        opportunity:opportunities(stage, value)
      `)
      .or(`full_name.ilike.%${q}%,phone_number.ilike.%${q}%,email_address.ilike.%${q}%,lead_id.ilike.%${q}%`)
      .limit(20),
    supabase
      .from('properties')
      .select('id, property_id, name, type, location, price, status')
      .or(`name.ilike.%${q}%,location.ilike.%${q}%,property_id.ilike.%${q}%`)
      .limit(10),
  ]);

  const totalResults = (leads?.length ?? 0) + (properties?.length ?? 0);

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">Search Results</h1>
        <p className="text-sm text-gray-500 mt-1">
          {totalResults} result{totalResults !== 1 ? 's' : ''} for <span className="font-semibold text-gray-800">"{q}"</span>
        </p>
      </div>

      {totalResults === 0 && (
        <div className="text-center py-20">
          <Search className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400">No leads or properties match your search.</p>
          <p className="text-sm text-gray-300 mt-1">Try a different name, phone number, or ID.</p>
        </div>
      )}

      {/* Leads */}
      {leads && leads.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-[#1E6FFF]" />
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">
              Leads <span className="text-gray-400 font-normal">({leads.length})</span>
            </h2>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="divide-y divide-gray-50">
              {leads.map((lead: any) => (
                <Link key={lead.id} href={`/leads/${lead.id}`}
                  className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-gray-900">{lead.full_name}</p>
                      {lead.status === 'archived' && (
                        <span className="text-[10px] font-bold bg-gray-100 text-gray-500 rounded px-1">archived</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <p className="text-xs font-mono text-gray-400">{lead.lead_id}</p>
                      <p className="text-xs text-gray-500">{lead.phone_number}</p>
                      {lead.email_address && <p className="text-xs text-gray-400">{lead.email_address}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="neutral">{LEAD_SOURCE_LABELS[lead.source as LeadSource]}</Badge>
                    {lead.opportunity && (
                      <Badge variant={lead.opportunity.stage === 'closed_won' ? 'success' : lead.opportunity.stage === 'closed_lost' ? 'danger' : 'info'}>
                        {PIPELINE_STAGE_LABELS[lead.opportunity.stage as PipelineStage]}
                      </Badge>
                    )}
                    {lead.opportunity?.value && (
                      <span className="text-xs font-semibold text-emerald-600">{formatCurrency(lead.opportunity.value)}</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Properties */}
      {properties && properties.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Building2 className="w-4 h-4 text-[#1E6FFF]" />
            <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono">
              Properties <span className="text-gray-400 font-normal">({properties.length})</span>
            </h2>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="divide-y divide-gray-50">
              {properties.map((prop: any) => (
                <Link key={prop.id} href={`/properties/${prop.id}`}
                  className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors">
                  <div>
                    <p className="font-semibold text-gray-900">{prop.name}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      <p className="text-xs font-mono text-gray-400">{prop.property_id}</p>
                      <p className="text-xs text-gray-500">{prop.location}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="neutral">{PROPERTY_TYPE_LABELS[prop.type as PropertyType]}</Badge>
                    <Badge variant={prop.status === 'available' ? 'success' : prop.status === 'reserved' ? 'warning' : 'danger'}>
                      {prop.status}
                    </Badge>
                    <span className="text-xs font-semibold text-[#1E6FFF]">{formatCurrency(prop.price)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
