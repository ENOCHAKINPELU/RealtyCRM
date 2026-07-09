import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  const canManage = ['administrator', 'sales_manager'].includes(profile?.role ?? '');
  if (!canManage) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const { action, leadIds, assignedUserId } = body as {
    action: 'reassign' | 'archive' | 'restore';
    leadIds: string[];
    assignedUserId?: string;
  };

  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    return NextResponse.json({ error: 'No leads selected' }, { status: 400 });
  }

  if (action === 'reassign') {
    if (!assignedUserId) return NextResponse.json({ error: 'assignedUserId required' }, { status: 400 });

    const { error } = await supabase
      .from('leads')
      .update({ assigned_user_id: assignedUserId })
      .in('id', leadIds);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const { data: assignee } = await supabase.from('users').select('name').eq('id', assignedUserId).single();
    await supabase.from('audit_logs').insert(
      leadIds.map(id => ({
        user_id: user.id,
        action: 'bulk_reassign',
        entity: 'lead',
        entity_id: id,
        metadata: { assigned_to: assignedUserId, assigned_name: assignee?.name },
      }))
    );

    return NextResponse.json({ success: true, affected: leadIds.length });
  }

  if (action === 'archive' || action === 'restore') {
    const newStatus = action === 'archive' ? 'archived' : 'active';
    const { error } = await supabase
      .from('leads')
      .update({ status: newStatus })
      .in('id', leadIds);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await supabase.from('audit_logs').insert(
      leadIds.map(id => ({
        user_id: user.id,
        action: `bulk_${action}`,
        entity: 'lead',
        entity_id: id,
        metadata: { new_status: newStatus },
      }))
    );

    return NextResponse.json({ success: true, affected: leadIds.length });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
