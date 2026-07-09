-- Migration: Add notes column to leads table
ALTER TABLE leads ADD COLUMN IF NOT EXISTS notes text;

-- Add stage_updated_at to opportunities if missing
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS stage_updated_at timestamptz DEFAULT NOW();

-- Index to speed up upcoming inspections query
CREATE INDEX IF NOT EXISTS idx_inspections_scheduled_date ON inspections(scheduled_date, status);

-- Index for workflow_logs filtering
CREATE INDEX IF NOT EXISTS idx_workflow_logs_outcome ON workflow_logs(outcome);
CREATE INDEX IF NOT EXISTS idx_workflow_logs_executed_at ON workflow_logs(executed_at DESC);
