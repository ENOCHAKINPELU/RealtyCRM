// ─── Enumerations ────────────────────────────────────────────────────────────

export type UserRole = 'super_admin' | 'administrator' | 'sales_manager' | 'sales_executive';

export type CompanyStatus = 'active' | 'exempt';

export type PipelineStage =
  | 'new_lead'
  | 'contacted'
  | 'interested'
  | 'inspection_scheduled'
  | 'inspection_completed'
  | 'negotiation'
  | 'payment_processing'
  | 'closed_won'
  | 'closed_lost';

export type ActivityStatus = 'pending' | 'completed' | 'overdue';
export type ActivityType = 'phone_call' | 'whatsapp_message' | 'email' | 'site_visit' | 'meeting';

export type InspectionStatus = 'scheduled' | 'completed' | 'rescheduled' | 'cancelled';
export type InspectionFeedback = 'interested' | 'not_interested' | 'requires_follow_up';

export type PropertyStatus = 'available' | 'reserved' | 'sold';
export type PropertyType = 'land' | 'apartment' | 'duplex' | 'bungalow' | 'terrace' | 'detached' | 'semi_detached' | 'commercial' | 'other';

export type LeadSource =
  | 'website'
  | 'facebook_ads'
  | 'instagram_ads'
  | 'whatsapp'
  | 'referral'
  | 'walk_in'
  | 'property_portals'
  | 'other';

export type LostReason =
  | 'budget_issues'
  | 'competitor_purchase'
  | 'lost_interest'
  | 'unreachable'
  | 'other';

export type NotificationEventType =
  | 'lead_assigned'
  | 'lead_reassigned'
  | 'follow_up_due'
  | 'follow_up_overdue'
  | 'inspection_scheduled'
  | 'inspection_completed'
  | 'opportunity_stalled'
  | 'deal_closed_won';

// ─── Core Entities ────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  avatar_url?: string;
  company_id: string | null; // null only for role === 'super_admin'
  created_at: string;
  updated_at: string;
}

export interface Company {
  id: string;
  name: string;
  status: CompanyStatus;
  trial_ends_at: string;
  access_expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface AccessCode {
  id: string;
  company_id: string;
  code: string;
  extends_days: number;
  issued_by: string;
  issued_at: string;
  redeemed_at?: string;
  redeemed_by?: string;
  notes?: string;
}

export interface PlatformSettings {
  id: 1;
  bank_name?: string;
  bank_account_name?: string;
  bank_account_number?: string;
  support_email?: string;
  support_phone?: string;
  price_note?: string;
  updated_at: string;
  updated_by?: string;
}

export interface Lead {
  id: string;
  lead_id: string; // human-readable e.g. LD-0001
  full_name: string;
  phone_number: string;
  email_address?: string;
  preferred_location?: string;
  budget_min?: number;
  budget_max?: number;
  property_type?: PropertyType;
  source: LeadSource;
  status: 'active' | 'archived';
  score?: number;
  notes?: string;
  assigned_user_id?: string;
  assigned_user?: User;
  created_by?: string;
  created_at: string;
  updated_at?: string;
  opportunity?: Opportunity;
  activities?: Activity[];
}

export interface Opportunity {
  id: string;
  lead_id: string;
  lead?: Lead;
  stage: PipelineStage;
  value?: number;
  property_id?: string;
  property?: Property;
  lost_reason?: LostReason;
  notes?: string;
  assigned_user_id?: string;
  assigned_user?: User;
  stage_updated_at: string;
  created_at: string;
  updated_at: string;
}

export interface Property {
  id: string;
  property_id: string; // human-readable e.g. PROP-0001
  name: string;
  type: PropertyType;
  location: string;
  price: number;
  description?: string;
  status: PropertyStatus;
  images?: string[];
  videos?: string[];
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  lead_id: string;
  lead?: Lead;
  type: ActivityType;
  assigned_user_id: string;
  assigned_user?: User;
  due_date: string;
  priority: 'low' | 'medium' | 'high';
  status: ActivityStatus;
  notes?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Inspection {
  id: string;
  lead_id: string;
  lead?: Lead;
  property_id: string;
  property?: Property;
  scheduled_date: string;
  scheduled_time: string;
  agent_id: string;
  agent?: User;
  status: InspectionStatus;
  feedback?: InspectionFeedback;
  feedback_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  event_type: NotificationEventType;
  title: string;
  message: string;
  payload?: Record<string, unknown>;
  read_at?: string;
  created_at: string;
}

export interface WorkflowLog {
  id: string;
  workflow: string;
  lead_id?: string;
  executed_at: string;
  outcome: 'success' | 'failure';
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditLog {
  id: string;
  user_id: string;
  user?: User;
  action: string;
  entity: string;
  entity_id: string;
  timestamp?: string;
  created_at?: string;
  metadata?: Record<string, unknown>;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardLeadsPanel {
  total_leads: number;
  new_leads: number;
  active_leads: number;
  lost_leads: number;
}

export interface DashboardSalesPanel {
  opportunities: number;
  inspections: number;
  negotiations: number;
  closed_sales: number;
}

export interface DashboardRevenuePanel {
  pipeline_value: number;
  forecast_revenue: number;
  closed_revenue: number;
}

export interface DashboardMarketingPanel {
  leads_by_source: { source: LeadSource; count: number }[];
  conversion_by_source: { source: LeadSource; rate: number }[];
  top_performing_channels: LeadSource[];
}

export interface DashboardData {
  leads: DashboardLeadsPanel;
  sales: DashboardSalesPanel;
  revenue: DashboardRevenuePanel;
  marketing: DashboardMarketingPanel;
}

// ─── API / Form Types ─────────────────────────────────────────────────────────

export interface CreateLeadInput {
  full_name: string;
  phone_number: string;
  email_address?: string;
  preferred_location?: string;
  budget_min?: number;
  budget_max?: number;
  property_type?: PropertyType;
  source: LeadSource;
  assigned_user_id?: string;
}

export interface CreatePropertyInput {
  name: string;
  type: PropertyType;
  location: string;
  price: number;
  description?: string;
  images?: string[];
}

export interface CreateActivityInput {
  lead_id: string;
  type: ActivityType;
  assigned_user_id: string;
  due_date: string;
  priority: 'low' | 'medium' | 'high';
  notes?: string;
}

export interface CreateInspectionInput {
  lead_id: string;
  property_id: string;
  scheduled_date: string;
  scheduled_time: string;
  agent_id: string;
}

export interface UpdateOpportunityStageInput {
  stage: PipelineStage;
  lost_reason?: LostReason;
  value?: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const PIPELINE_STAGE_LABELS: Record<PipelineStage, string> = {
  new_lead: 'New Lead',
  contacted: 'Contacted',
  interested: 'Interested',
  inspection_scheduled: 'Inspection Scheduled',
  inspection_completed: 'Inspection Completed',
  negotiation: 'Negotiation',
  payment_processing: 'Payment Processing',
  closed_won: 'Closed Won',
  closed_lost: 'Closed Lost',
};

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  website: 'Website',
  facebook_ads: 'Facebook Ads',
  instagram_ads: 'Instagram Ads',
  whatsapp: 'WhatsApp',
  referral: 'Referral',
  walk_in: 'Walk-In',
  property_portals: 'Property Portals',
  other: 'Other',
};

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  phone_call: 'Phone Call',
  whatsapp_message: 'WhatsApp Message',
  email: 'Email',
  site_visit: 'Site Visit',
  meeting: 'Meeting',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  land: 'Land',
  apartment: 'Apartment',
  duplex: 'Duplex',
  bungalow: 'Bungalow',
  terrace: 'Terrace',
  detached: 'Detached',
  semi_detached: 'Semi-Detached',
  commercial: 'Commercial',
  other: 'Other',
};

export const LOST_REASON_LABELS: Record<LostReason, string> = {
  budget_issues: 'Budget Issues',
  competitor_purchase: 'Competitor Purchase',
  lost_interest: 'Lost Interest',
  unreachable: 'Unreachable',
  other: 'Other',
};

export const PIPELINE_STAGES: PipelineStage[] = [
  'new_lead',
  'contacted',
  'interested',
  'inspection_scheduled',
  'inspection_completed',
  'negotiation',
  'payment_processing',
  'closed_won',
  'closed_lost',
];
