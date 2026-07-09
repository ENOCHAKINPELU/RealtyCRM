import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { formatDateTime } from '@/lib/utils';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { RetryWorkflowButton } from '@/components/workflow/RetryWorkflowButton';
import { AutoSubmitSelect } from '@/components/ui/AutoSubmitSelect';
import Link from 'next/link';

const workflowLabels: Record<string, string> = {
  W1_new_lead: 'W1 — New Lead Welcome',
  W2_3day_silence: 'W2 — 3-Day Silence',
  W3_7day_silence: 'W3 — 7-Day Silence',
  W4_inspection_completed: 'W4 — Inspection Follow-Up',
};

const workflowTemplates = [
  {
    id: 'W1_new_lead',
    name: 'W1 — New Lead Welcome',
    trigger: 'Webhook → POST /api/n8n/new-lead',
    description: 'Fires when a lead is created. Sends a WhatsApp greeting + internal Slack notification to the assigned agent.',
    steps: ['Receive lead payload via webhook', 'Look up agent phone from Supabase', 'Send WhatsApp message via Twilio/Meta API', 'Post Slack message to #new-leads channel', 'Log outcome to workflow_logs'],
  },
  {
    id: 'W2_3day_silence',
    name: 'W2 — 3-Day Silence',
    trigger: 'Cron: daily 09:00 → GET /api/cron/remind-activities',
    description: 'Re-engages leads with no activity in 3 days. Sends a follow-up WhatsApp and creates a pending activity.',
    steps: ['Query leads with last_activity > 3 days ago', 'Skip archived or closed leads', 'Send WhatsApp follow-up template', 'Insert pending activity in Supabase', 'Log outcome to workflow_logs'],
  },
  {
    id: 'W3_7day_silence',
    name: 'W3 — 7-Day Silence',
    trigger: 'Cron: daily 09:00 → GET /api/cron/remind-activities',
    description: 'Escalates to manager when a lead has been silent for 7 days. Triggers stalled-lead notification.',
    steps: ['Query leads with last_activity > 7 days ago', 'Find assigned manager from RBAC', 'Send manager email alert', 'Create stalled-lead notification in Supabase', 'Log outcome to workflow_logs'],
  },
  {
    id: 'W4_inspection_completed',
    name: 'W4 — Inspection Follow-Up',
    trigger: 'Webhook → triggered from UpdateInspection API',
    description: 'When inspection status changes to "completed", sends a feedback request to the lead via WhatsApp.',
    steps: ['Receive inspection update webhook', 'Confirm status = completed', 'Send WhatsApp feedback survey link', 'Create follow-up activity for agent', 'Log outcome to workflow_logs'],
  },
];

interface PageProps {
  searchParams: Promise<{ workflow?: string; outcome?: string; page?: string }>;
}

const PAGE_SIZE = 50;

export default async function WorkflowLogsPage({ searchParams }: PageProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('users').select('role').eq('id', user!.id).single();

  if (profile?.role !== 'administrator') redirect('/dashboard');

  const params = await searchParams;
  const workflowFilter = params.workflow ?? '';
  const outcomeFilter = params.outcome ?? '';
  const page = Number(params.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from('workflow_logs')
    .select(`
      *,
      lead:leads(lead_id, full_name)
    `, { count: 'exact' })
    .order('executed_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (workflowFilter) query = query.eq('workflow', workflowFilter);
  if (outcomeFilter) query = query.eq('outcome', outcomeFilter);

  const { data: logs, count } = await query;
  const totalPages = Math.ceil((count ?? 0) / PAGE_SIZE);

  const successCount = logs?.filter(l => l.outcome === 'success').length ?? 0;
  const failureCount = logs?.filter(l => l.outcome === 'failure').length ?? 0;

  return (
    <div className="p-6 max-w-6xl">
      <div className="mb-6">
        <p className="text-xs font-bold tracking-widest text-[#1E6FFF] uppercase font-mono mb-1">Admin</p>
        <h1 className="text-2xl font-extrabold text-gray-900">Workflow Logs</h1>
        <p className="text-sm text-gray-500 mt-1">n8n automation execution history</p>
      </div>

      {/* Workflow Templates */}
      <div className="mb-8">
        <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest font-mono mb-3">n8n Workflow Templates</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-2">
          {workflowTemplates.map(wf => (
            <div key={wf.id} className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3 mb-2">
                <p className="font-bold text-gray-900 text-sm">{wf.name}</p>
                <RetryWorkflowButton workflowId={wf.id} />
              </div>
              <p className="text-xs text-gray-500 mb-3">{wf.description}</p>
              <div className="bg-gray-50 rounded-lg px-3 py-2 mb-3 border border-gray-100">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Trigger</p>
                <p className="text-xs font-mono text-[#1E6FFF]">{wf.trigger}</p>
              </div>
              <ol className="space-y-1">
                {wf.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                    <span className="w-4 h-4 rounded-full bg-[#1E6FFF]/10 text-[#1E6FFF] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-6 flex flex-wrap gap-3 items-center">
        <form method="GET" className="flex gap-2">
          {workflowFilter && <input type="hidden" name="workflow" value={workflowFilter} />}
          <AutoSubmitSelect name="outcome" defaultValue={outcomeFilter}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">All Outcomes</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
          </AutoSubmitSelect>
        </form>
        <form method="GET" className="flex gap-2">
          {outcomeFilter && <input type="hidden" name="outcome" value={outcomeFilter} />}
          <AutoSubmitSelect name="workflow" defaultValue={workflowFilter}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">All Workflows</option>
            {Object.entries(workflowLabels).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </AutoSubmitSelect>
        </form>
        {(workflowFilter || outcomeFilter) && (
          <Link href="/workflow-logs" className="text-sm text-gray-500 hover:text-red-600">Clear filters</Link>
        )}
        <div className="ml-auto flex gap-3 text-xs">
          <span className="text-emerald-600 font-semibold">{successCount} success</span>
          <span className="text-red-500 font-semibold">{failureCount} failures</span>
          <span className="text-gray-400">{count} total</span>
        </div>
      </div>

      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Timestamp</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Workflow</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Lead</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Outcome</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">Error / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(!logs || logs.length === 0) && (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-gray-400">
                    No workflow logs yet. Logs appear here when n8n workflows execute.
                  </td>
                </tr>
              )}
              {logs?.map((log: any) => (
                <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="text-xs font-mono text-gray-500 whitespace-nowrap">
                      {formatDateTime(log.executed_at)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-gray-700">
                      {workflowLabels[log.workflow] ?? log.workflow}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {log.lead ? (
                      <Link href={`/leads/${log.lead_id}`} className="hover:text-[#1E6FFF]">
                        <p className="text-xs font-semibold text-gray-900">{log.lead.full_name}</p>
                        <p className="text-xs font-mono text-gray-400">{log.lead.lead_id}</p>
                      </Link>
                    ) : (
                      <span className="text-xs font-mono text-gray-400">{log.lead_id}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={log.outcome === 'success' ? 'success' : 'danger'}>{log.outcome}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {log.error ? (
                        <p className="text-xs text-red-600 font-mono flex-1">{log.error}</p>
                      ) : log.metadata ? (
                        <p className="text-xs text-gray-400 font-mono truncate max-w-[200px]">
                          {JSON.stringify(log.metadata)}
                        </p>
                      ) : <span className="text-gray-300 flex-1">—</span>}
                      {log.outcome === 'failure' && (
                        <RetryWorkflowButton workflowId={log.workflow} logId={log.id} leadId={log.lead_id} />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <p className="text-xs text-gray-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link href={`/workflow-logs?${new URLSearchParams({ ...(workflowFilter ? { workflow: workflowFilter } : {}), ...(outcomeFilter ? { outcome: outcomeFilter } : {}), page: String(page - 1) })}`}
                  className="px-3 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg hover:bg-gray-50">
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link href={`/workflow-logs?${new URLSearchParams({ ...(workflowFilter ? { workflow: workflowFilter } : {}), ...(outcomeFilter ? { outcome: outcomeFilter } : {}), page: String(page + 1) })}`}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1E6FFF] text-white rounded-lg hover:bg-[#1558CC]">
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
