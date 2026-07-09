import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const {
    full_name, phone_number, email_address, preferred_location,
    budget_min, budget_max, property_type, source,
  } = body;

  if (!full_name || !phone_number || !source) {
    return NextResponse.json({ error: 'full_name, phone_number, source are required' }, { status: 400 });
  }

  // Generate sequential lead_id
  const { data: lastLead } = await supabase
    .from('leads')
    .select('lead_id')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  const lastSeq = parseInt(lastLead?.lead_id?.replace('LD-', '') ?? '0');
  const lead_id = `LD-${String(lastSeq + 1).padStart(4, '0')}`;

  // Round-robin: pick sales exec with fewest leads
  const { data: agents } = await supabase
    .from('users')
    .select('id')
    .eq('role', 'sales_executive')
    .eq('status', 'active');

  let assignedUserId: string | null = null;

  if (agents && agents.length > 0) {
    const counts = await Promise.all(
      agents.map(async (u) => {
        const { count } = await supabase
          .from('leads')
          .select('id', { count: 'exact', head: true })
          .eq('assigned_user_id', u.id);
        return { id: u.id, count: count ?? 0 };
      })
    );
    assignedUserId = counts.sort((a, b) => a.count - b.count)[0].id;
  }

  const { data: lead, error: leadError } = await supabase
    .from('leads')
    .insert({
      lead_id,
      full_name,
      phone_number,
      email_address: email_address || null,
      preferred_location: preferred_location || null,
      budget_min: budget_min ? Number(budget_min) : null,
      budget_max: budget_max ? Number(budget_max) : null,
      property_type: property_type || null,
      source,
      created_by: user.id,
      assigned_user_id: assignedUserId,
    })
    .select()
    .single();

  if (leadError) return NextResponse.json({ error: leadError.message }, { status: 500 });

  // Create opportunity
  await supabase.from('opportunities').insert({
    lead_id: lead.id,
    stage: 'new_lead',
    assigned_user_id: assignedUserId ?? user.id,
  });

  // TODO: Create first follow-up activity via n8n W1 in v2.0

  // Notify assigned agent
  if (assignedUserId) {
    await supabase.from('notifications').insert({
      user_id: assignedUserId,
      event_type: 'lead_assigned',
      title: 'New lead assigned to you',
      message: `${full_name} has been assigned to you. Follow up promptly!`,
      lead_id: lead.id,
    });
  }

  // Notify all active managers (PRD §13: manager receives confirmation on assignment)
  const { data: managers } = await supabase
    .from('users')
    .select('id')
    .eq('role', 'sales_manager')
    .eq('status', 'active');

  if (managers && managers.length > 0) {
    await supabase.from('notifications').insert(
      managers.map(m => ({
        user_id: m.id,
        event_type: 'lead_assigned',
        title: 'New lead captured',
        message: `${full_name} (${lead_id}) was captured from ${source} and assigned via round-robin.`,
        lead_id: lead.id,
      }))
    );
  }

  // Write audit log
  await supabase.from('audit_logs').insert({
    user_id: user.id,
    action: 'create_lead',
    entity: 'lead',
    entity_id: lead.id,
    metadata: { full_name, source, assigned_to: assignedUserId },
  });

  // TODO: n8n W1 workflow trigger will be enabled in v2.0
  // For now, all notifications and task creation happen inline above

  return NextResponse.json({ success: true, lead });
}
