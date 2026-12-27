import { Schema, model } from 'mongoose'
import { REPORT_STATUSES, type IOwnerReport } from '../types/ownerReport'
import { stripInternalFields } from '../utils/serialize'

// Real-life figures an owner shares about their motorcycle. Kept apart from the
// Motorcycle document: they never overwrite the official specs, and stay hidden
// until an admin approves them.
const ownerReportSchema = new Schema<IOwnerReport>(
  {
    motorcycle: { type: Schema.Types.ObjectId, ref: 'Motorcycle' },
    // Free text, when the motorcycle is not on the site yet. An admin links the
    // report to a real motorcycle on approval.
    requestedModel: { type: String },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    consumption: { type: Number }, // L/100 km
    mileage: { type: Number }, // km
    maintenanceCost: { type: Number }, // € per year
    pros: { type: String },
    cons: { type: String },
    status: { type: String, enum: REPORT_STATUSES, default: 'pending' },
    createdAt: { type: Date, default: Date.now }
  },
  { toJSON: stripInternalFields }
)

// One report per rider and motorcycle. Partial: reports without a motorcycle
// yet, or whose author deleted their account, must not collide.
ownerReportSchema.index(
  { user: 1, motorcycle: 1 },
  {
    unique: true,
    partialFilterExpression: {
      user: { $exists: true },
      motorcycle: { $exists: true }
    }
  }
)
ownerReportSchema.index({ motorcycle: 1, status: 1 })
ownerReportSchema.index({ status: 1, createdAt: -1 })

export default model<IOwnerReport>('OwnerReport', ownerReportSchema)
