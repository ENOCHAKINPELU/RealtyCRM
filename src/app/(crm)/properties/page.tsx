import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PROPERTY_TYPE_LABELS, type PropertyType, type PropertyStatus } from '@/lib/types';
import { NewPropertyButton } from '@/components/properties/NewPropertyButton';
import { EditPropertyButton } from '@/components/properties/EditPropertyButton';
import { PropertyStatusButton } from '@/components/properties/PropertyStatusButton';
import { RealtimeRefresher } from '@/components/ui/RealtimeRefresher';
import { AutoSubmitSelect } from '@/components/ui/AutoSubmitSelect';
import { MapPin, DollarSign, Search, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';

const statusConfig: Record<PropertyStatus, { label: string; variant: 'success' | 'warning' | 'danger' }> = {
  available: { label: 'Available', variant: 'success' },
  reserved: { label: 'Reserved', variant: 'warning' },
  sold: { label: 'Sold', variant: 'danger' },
};

const typeOptions = [
  { value: '', label: 'All Types' },
  ...Object.entries(PROPERTY_TYPE_LABELS).map(([value, label]) => ({ value, label })),
];

const statusOptions = [
  { value: '', label: 'All Status' },
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
];

interface PageProps {
  searchParams: Promise<{ q?: string; type?: string; status?: string }>;
}

export default async function PropertiesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const q = params.q ?? '';
  const typeFilter = params.type ?? '';
  const statusFilter = params.status ?? '';

  const supabase = await createClient();

  let query = supabase.from('properties').select('*').order('created_at', { ascending: false });

  if (q) {
    query = query.or(`name.ilike.%${q}%,location.ilike.%${q}%,property_id.ilike.%${q}%`);
  }
  if (typeFilter) query = query.eq('type', typeFilter);
  if (statusFilter) query = query.eq('status', statusFilter);

  const { data: properties } = await query;

  const { data: counts } = await supabase
    .from('properties')
    .select('status');

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();
  const canEdit = ['administrator', 'sales_manager'].includes(profile?.role ?? '');

  const byStatus = {
    available: counts?.filter(p => p.status === 'available').length ?? 0,
    reserved: counts?.filter(p => p.status === 'reserved').length ?? 0,
    sold: counts?.filter(p => p.status === 'sold').length ?? 0,
  };

  return (
    <div className="p-6">
      <RealtimeRefresher tables={['properties']} />
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Properties</h1>
          <div className="flex gap-3 mt-1">
            <span className="text-sm text-emerald-600 font-semibold">{byStatus.available} available</span>
            <span className="text-sm text-amber-600 font-semibold">{byStatus.reserved} reserved</span>
            <span className="text-sm text-red-600 font-semibold">{byStatus.sold} sold</span>
          </div>
        </div>
        {canEdit && <NewPropertyButton />}
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-6 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <form method="GET">
            <input
              name="q"
              defaultValue={q}
              placeholder="Search properties…"
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {typeFilter && <input type="hidden" name="type" value={typeFilter} />}
            {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
          </form>
        </div>

        <div className="flex gap-2 items-center">
          <SlidersHorizontal className="w-4 h-4 text-gray-400" />
          <form method="GET" className="flex gap-2">
            {q && <input type="hidden" name="q" value={q} />}
            <AutoSubmitSelect name="type" defaultValue={typeFilter}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {typeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </AutoSubmitSelect>
            <AutoSubmitSelect name="status" defaultValue={statusFilter}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {statusOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </AutoSubmitSelect>
          </form>
        </div>

        {(q || typeFilter || statusFilter) && (
          <Link href="/properties" className="text-sm text-gray-500 hover:text-red-600 transition-colors">
            Clear filters
          </Link>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(!properties || properties.length === 0) && (
          <div className="col-span-full text-center py-16 text-gray-400">
            {q || typeFilter || statusFilter ? 'No properties match your filters.' : 'No properties yet. Add your first property listing.'}
          </div>
        )}
        {properties?.map((property) => (
          <div key={property.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group">
            <Link href={`/properties/${property.id}`} className="block">
              <div className="h-36 bg-gradient-to-br from-[#0A1F3C] to-[#1E6FFF] flex items-center justify-center relative">
                <svg width="48" height="48" viewBox="0 0 120 120" className="opacity-30">
                  <path d="M30 58 L60 34 L90 58" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
                  <rect x="38" y="74" width="11" height="16" rx="5" fill="#fff"/>
                  <rect x="54.5" y="66" width="11" height="24" rx="5" fill="#fff"/>
                  <rect x="71" y="58" width="11" height="32" rx="5" fill="#fff"/>
                </svg>
                <div className="absolute top-3 right-3">
                  <Badge variant={statusConfig[property.status as PropertyStatus].variant}>
                    {statusConfig[property.status as PropertyStatus].label}
                  </Badge>
                </div>
              </div>
            </Link>
            <div className="p-4">
              <div className="mb-2">
                <Link href={`/properties/${property.id}`} className="hover:text-[#1E6FFF]">
                  <p className="font-bold text-gray-900 leading-tight">{property.name}</p>
                </Link>
                <p className="text-xs font-mono text-gray-400">{property.property_id}</p>
              </div>
              <div className="space-y-1.5 text-sm mb-3">
                <div className="flex items-center gap-2 text-gray-600">
                  <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  {property.location}
                </div>
                <div className="flex items-center gap-2 text-gray-600 font-semibold">
                  <DollarSign className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  {formatCurrency(property.price)}
                </div>
              </div>
              {property.description && (
                <p className="text-xs text-gray-500 mb-3 line-clamp-2">{property.description}</p>
              )}
              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">{PROPERTY_TYPE_LABELS[property.type as PropertyType]}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit
                    ? <PropertyStatusButton propertyId={property.id} currentStatus={property.status as any} />
                    : <Badge variant={statusConfig[property.status as PropertyStatus].variant}>{statusConfig[property.status as PropertyStatus].label}</Badge>
                  }
                  {canEdit && <EditPropertyButton property={property as any} />}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
