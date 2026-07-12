import { createClient as createServiceClient } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'RealtyCRM <onboarding@resend.dev>';

async function isAuthorized(request: NextRequest): Promise<boolean> {
  // Automated calls (Vercel Cron) authenticate via shared secret
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader === `Bearer ${process.env.CRON_SECRET}`) {
    return true;
  }

  // Manual calls from the UI authenticate via the user's session
  const sessionClient = await createServerClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) return false;

  const { data: profile } = await sessionClient.from('users').select('role').eq('id', user.id).single();
  return ['administrator', 'sales_manager'].includes(profile?.role ?? '');
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAuthorized(request))) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { error: 'Email is not configured. Set RESEND_API_KEY in the environment.' },
        { status: 503 }
      );
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const supabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 1. Get all overdue activities
    const { data: overdueActivities, error: overdueError } = await supabase
      .from('activities')
      .select(`
        id,
        type,
        due_date,
        notes,
        leads(full_name, phone_number),
        assigned_user:assigned_user_id(id, email, full_name)
      `)
      .eq('status', 'pending')
      .lt('due_date', new Date().toISOString())
      .limit(100);

    if (overdueError) throw overdueError;

    // 2. Get all activities due today
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    const { data: todayActivities, error: todayError } = await supabase
      .from('activities')
      .select(`
        id,
        type,
        due_date,
        notes,
        leads(full_name, phone_number),
        assigned_user:assigned_user_id(id, email, full_name)
      `)
      .eq('status', 'pending')
      .gte('due_date', todayStart.toISOString())
      .lt('due_date', todayEnd.toISOString())
      .limit(100);

    if (todayError) throw todayError;

    // 3. Group by user and send emails
    const userEmails: { [userId: string]: { user: any; overdue: any[]; today: any[] } } = {};

    // Process overdue
    overdueActivities?.forEach((activity: any) => {
      const userId = activity.assigned_user.id;
      if (!userEmails[userId]) {
        userEmails[userId] = {
          user: activity.assigned_user,
          overdue: [],
          today: []
        };
      }
      userEmails[userId].overdue.push(activity);
    });

    // Process today
    todayActivities?.forEach((activity: any) => {
      const userId = activity.assigned_user.id;
      if (!userEmails[userId]) {
        userEmails[userId] = {
          user: activity.assigned_user,
          overdue: [],
          today: []
        };
      }
      userEmails[userId].today.push(activity);
    });

    // 4. Send emails
    const sentEmails = [];
    for (const [userId, data] of Object.entries(userEmails)) {
      const { user, overdue, today } = data;

      if (!user.email) continue;

      const emailContent = generateEmailContent(user.full_name, overdue, today);

      const { error: sendError } = await resend.emails.send({
        from: FROM_EMAIL,
        to: user.email,
        html: emailContent,
        subject: `⏰ RealtyCRM: You have ${overdue.length} overdue + ${today.length} due today`
      });

      if (sendError) {
        console.error(`Failed to send email to ${user.email}:`, sendError);
      } else {
        sentEmails.push({
          user: user.full_name,
          email: user.email,
          overdueCount: overdue.length,
          todayCount: today.length
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Sent ${sentEmails.length} reminder emails`,
      details: sentEmails
    });

  } catch (error) {
    console.error('Email reminder error:', error);
    return NextResponse.json(
      { error: 'Failed to send reminders', details: String(error) },
      { status: 500 }
    );
  }
}

function generateEmailContent(agentName: string, overdue: any[], today: any[]): string {
  const activityIcon: { [key: string]: string } = {
    phone_call: '📞',
    whatsapp_message: '💬',
    email: '📧',
    site_visit: '🏢',
    meeting: '👥'
  };

  let overdueHtml = '';
  if (overdue.length > 0) {
    overdueHtml = `
      <h3 style="color: #dc2626; margin-top: 20px;">🔴 OVERDUE (${overdue.length})</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <tr style="background: #fef2f2; border: 1px solid #fecaca;">
          <th style="padding: 10px; text-align: left;">Lead</th>
          <th style="padding: 10px; text-align: left;">Activity</th>
          <th style="padding: 10px; text-align: left;">Due</th>
        </tr>
        ${overdue.map((a: any) => `
          <tr style="border: 1px solid #fecaca;">
            <td style="padding: 10px;"><strong>${a.leads.full_name}</strong> (${a.leads.phone_number})</td>
            <td style="padding: 10px;">${activityIcon[a.type] || '•'} ${a.type.replace(/_/g, ' ')}</td>
            <td style="padding: 10px; color: #dc2626;"><strong>${new Date(a.due_date).toLocaleDateString()}</strong></td>
          </tr>
        `).join('')}
      </table>
    `;
  }

  let todayHtml = '';
  if (today.length > 0) {
    todayHtml = `
      <h3 style="color: #ea580c; margin-top: 20px;">🟠 DUE TODAY (${today.length})</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <tr style="background: #fff7ed; border: 1px solid #fed7aa;">
          <th style="padding: 10px; text-align: left;">Lead</th>
          <th style="padding: 10px; text-align: left;">Activity</th>
          <th style="padding: 10px; text-align: left;">Time</th>
        </tr>
        ${today.map((a: any) => `
          <tr style="border: 1px solid #fed7aa;">
            <td style="padding: 10px;"><strong>${a.leads.full_name}</strong> (${a.leads.phone_number})</td>
            <td style="padding: 10px;">${activityIcon[a.type] || '•'} ${a.type.replace(/_/g, ' ')}</td>
            <td style="padding: 10px;">${new Date(a.due_date).toLocaleTimeString()}</td>
          </tr>
        `).join('')}
      </table>
    `;
  }

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #1f2937;">Hi ${agentName}! 👋</h1>
      <p style="color: #6b7280; font-size: 16px;">Here's your activity summary:</p>
      
      ${overdueHtml}
      ${todayHtml}

      <div style="margin-top: 30px; padding: 20px; background: #f3f4f6; border-radius: 8px;">
        <p style="color: #6b7280; font-size: 14px;">
          📱 Open RealtyCRM to mark these as completed: 
          <a href="http://127.0.0.1:3000/follow-ups" style="color: #0284c7;">View Follow-ups</a>
        </p>
      </div>

      <p style="color: #9ca3af; font-size: 12px; margin-top: 30px;">
        Auto-sent by RealtyCRM • Do not reply to this email
      </p>
    </div>
  `;
}
