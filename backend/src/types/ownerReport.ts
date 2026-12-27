import type { Types } from 'mongoose'

export const REPORT_STATUSES = ['pending', 'approved', 'rejected'] as const
export type ReportStatus = (typeof REPORT_STATUSES)[number]

export interface IOwnerReport {
  motorcycle?: Types.ObjectId
  requestedModel?: string
  // Unset once the author deletes their account.
  user?: Types.ObjectId
  consumption?: number
  mileage?: number
  maintenanceCost?: number
  pros?: string
  cons?: string
  status: ReportStatus
  createdAt: Date
}
