// The shapes the API sends and accepts (backend/app/services, schemas.py).
// Dates are "YYYY-MM-DD"; times are local "YYYY-MM-DDTHH:MM:SS". Money is in cents.
import type { StageKey } from '../lib/stages'

export type ContactStatus = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email'

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface OrganizationRow extends Organization {
  contact_count: number
  open_deal_count: number
}

export interface Contact {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: ContactStatus
  organization_id: number | null
  organization_name: string | null
  created_at: string
  updated_at: string
}

export interface Deal {
  id: number
  name: string
  stage: StageKey
  value_cents: number
  probability: number
  close_date: string | null
  position: number
  organization_id: number | null
  organization_name: string | null
  main_contact_id: number | null
  main_contact_name: string | null
  late: boolean
  created_at: string
  updated_at: string
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[]
  deals: Deal[]
}

export interface ContactDetail extends Contact {
  deals: Deal[]
}

export interface Activity {
  id: number
  type: ActivityType
  contact_id: number | null
  deal_id: number | null
  description: string
  happened_at: string
  follow_up_date: string | null
  done: boolean
  created_at: string
  updated_at: string
}

export interface Ref {
  id: number
  name: string
}

export interface ActivityEntry {
  kind: 'activity'
  id: number
  type: ActivityType
  description: string
  at: string
  follow_up_date: string | null
  done: boolean
  contact: (Ref & { deleted: boolean }) | null
  deal: Ref | null
  /** Set on a deleted contact's activities, which link to the organization instead (concern 3). */
  organization: Ref | null
}

export interface StageEntry {
  kind: 'stage'
  id: number
  at: string
  from_stage: StageKey | null
  to_stage: StageKey
  deal: Ref
}

export type TimelineEntry = ActivityEntry | StageEntry

export interface StageHistoryRow {
  id: number
  deal_id: number
  from_stage: StageKey | null
  to_stage: StageKey
  changed_at: string
}

export interface OrganizationDeleteCheck {
  name: string
  contacts_to_unlink: number
  deals_to_unlink: number
  deals_to_delete: Ref[]
  /** Kept activities of its deleted contacts, which only its timeline shows. */
  activities_to_delete: number
}

export interface ContactDeleteCheck {
  name: string
  organization_name: string | null
  activity_count: number
  activities: 'kept' | 'deleted'
  deals_to_unlink: number
  deals_to_delete: Ref[]
}

export interface DealDeleteCheck {
  name: string
  activity_count: number
  is_open: boolean
}

export interface Dashboard {
  today: string
  kpis: {
    revenue_won_this_month_cents: number
    revenue_won_last_month_cents: number
    deals_won_this_month: number
    deals_won_last_month: number
    open_pipeline_cents: number
    open_deal_count: number
    expected_revenue_cents: number
    late_count: number
  }
  monthly: { month: string; revenue_cents: number; deals_won: number }[]
  funnel: { stage: StageKey; count: number; value_cents: number }[]
  pipeline: { stage: StageKey; count: number; value_cents: number; expected_cents: number }[]
  follow_ups: { overdue: ActivityEntry[]; upcoming: ActivityEntry[] }
  recent: TimelineEntry[]
}

// Request bodies. Blank optional text may be sent as "" or null; the API stores null.
export interface OrganizationInput {
  name: string
  website?: string | null
  industry?: string | null
  notes?: string | null
}

export interface ContactInput {
  name: string
  organization_id?: number | null
  email?: string | null
  phone?: string | null
  job_title?: string | null
  status?: ContactStatus
}

export interface DealInput {
  name: string
  organization_id?: number | null
  main_contact_id?: number | null
  stage?: StageKey
  value_cents?: number
  /** null means "follow the stage" (R11). */
  probability?: number | null
  close_date?: string | null
  confirm_reopen?: boolean
  new_close_date?: string | null
}

export interface DealMoveInput {
  stage: StageKey
  /** The card above the drop point. */
  before_id?: number | null
  /** The card below the drop point. */
  after_id?: number | null
  confirm_reopen?: boolean
  new_close_date?: string | null
}

export interface ActivityInput {
  type: ActivityType
  contact_id?: number | null
  deal_id?: number | null
  description: string
  happened_at?: string | null
  follow_up_date?: string | null
  done?: boolean
}
