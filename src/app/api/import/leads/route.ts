import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// CSV columns (case-insensitive header match):
// full_name*, phone_number*, email_address, source*, preferred_location, budget_min, budget_max, property_type
// * = required
const VALID_SOURCES = ['website', 'facebook_ads', 'instagram_ads', 'whatsapp', 'referral', 'walk_in', 'property_portals', 'other'];
const VALID_TYPES = ['land', 'apartment', 'duplex', 'bungalow', 'terrace', 'detached', 'semi_detached', 'commercial', 'other'];

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, ''));
  return lines.slice(1).map(line => {
    const values = line.match(/("(?:[^"]|"")*"|[^,]*)/g)?.map(v => v.replace(/^"|"$/g, '').replace(/""/g, '"').trim()) ?? [];
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? '']));
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role, id').eq('id', user.id).single();
  if (!['administrator', 'sales_manager'].includes(profile?.role ?? '')) {
    return NextResponse.json({ error: 'Forbidden: managers and admins only' }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });

  const text = await file.text();
  const rows = parseCSV(text);
  if (rows.length === 0) return NextResponse.json({ error: 'CSV is empty or has no data rows' }, { status: 400 });

  // Get next sequence value for lead IDs
  const { data: existingLeads } = await supabase
    .from('leads')
    .select('lead_id')
    .order('lead_id', { ascending: false })
    .limit(1);
  let seq = parseInt(existingLeads?.[0]?.lead_id?.replace('LD-', '') ?? '0') + 1;

  // Get all agents for round-robin
  const { data: agents } = await supabase
    .from('users')
    .select('id')
    .eq('status', 'active')
    .in('role', ['sales_executive', 'sales_manager'])
    .order('id');

  const imported: string[] = [];
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2; // 1-indexed + header row

    const fullName = row.full_name?.trim();
    const phone = row.phone_number?.trim();
    const source = row.source?.toLowerCase().trim();

    if (!fullName) { errors.push({ row: rowNum, error: 'Missing full_name' }); continue; }
    if (!phone) { errors.push({ row: rowNum, error: 'Missing phone_number' }); continue; }
    if (!source || !VALID_SOURCES.includes(source)) {
      errors.push({ row: rowNum, error: `Invalid source: "${source}". Must be: ${VALID_SOURCES.join(', ')}` });
      continue;
    }

    const propertyType = row.property_type?.toLowerCase().trim();
    if (propertyType && !VALID_TYPES.includes(propertyType)) {
      errors.push({ row: rowNum, error: `Invalid property_type: "${propertyType}"` });
      continue;
    }

    // Round-robin assignment
    const agentIdx = (seq - 1) % (agents?.length || 1);
    const assignedUserId = agents?.[agentIdx]?.id ?? profile?.id;

    const leadId = `LD-${String(seq).padStart(4, '0')}`;

    const { data: lead, error: insertError } = await supabase.from('leads').insert({
      lead_id: leadId,
      full_name: fullName,
      phone_number: phone,
      email_address: row.email_address?.trim() || null,
      source,
      preferred_location: row.preferred_location?.trim() || null,
      budget_min: row.budget_min ? Number(row.budget_min) : null,
      budget_max: row.budget_max ? Number(row.budget_max) : null,
      property_type: propertyType || null,
      status: 'active',
      assigned_user_id: assignedUserId,
      created_by: user.id,
    }).select('id').single();

    if (insertError) {
      errors.push({ row: rowNum, error: insertError.message });
      continue;
    }

    // Create initial opportunity
    if (lead?.id) {
      await supabase.from('opportunities').insert({
        lead_id: lead.id,
        stage: 'new_lead',
        assigned_user_id: assignedUserId,
      });
    }

    imported.push(leadId);
    seq++;
  }

  // Audit log
  await supabase.from('audit_logs').insert({
    user_id: user.id,
    action: 'import_leads',
    entity: 'leads',
    entity_id: 'bulk',
    metadata: { imported: imported.length, errors: errors.length, total: rows.length },
  });

  return NextResponse.json({
    imported: imported.length,
    errors: errors.length,
    total: rows.length,
    details: errors,
    leadIds: imported,
  });
}
