import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// n8n workflow callback — receives workflow execution results and logs them
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = await createClient();

    const { workflow, lead_id, outcome, error: errorMsg, metadata } = body;

    if (!workflow || !lead_id) {
      return NextResponse.json({ error: 'Missing required fields: workflow, lead_id' }, { status: 400 });
    }

    // Log workflow execution
    await supabase.from('workflow_logs').insert({
      workflow,
      lead_id,
      outcome: outcome ?? 'success',
      error: errorMsg ?? null,
      metadata: metadata ?? null,
    });

    // If n8n is reporting a notification to send, create it
    if (body.notify_user_id && body.event_type && body.title && body.message) {
      await supabase.from('notifications').insert({
        user_id: body.notify_user_id,
        event_type: body.event_type,
        title: body.title,
        message: body.message,
        payload: body.payload ?? null,
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}
