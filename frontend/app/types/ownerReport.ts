import type { IMotorcycle } from './motorcycles'
import type { IUserPublic } from './users'

export type ReportStatus = 'pending' | 'approved' | 'rejected'

export interface IOwnerFigures {
  consumption?: number
  mileage?: number
  maintenanceCost?: number
  pros?: string
  cons?: string
}

/** Retour d'un propriétaire, tel que le voit l'administration. */
export interface IOwnerReport extends IOwnerFigures {
  _id: string
  motorcycle?: Pick<IMotorcycle, '_id' | 'name' | 'year' | 'brand'> | null
  requestedModel?: string
  user?: IUserPublic | null
  status: ReportStatus
  createdAt: string
}

export interface IAverage {
  average: number
  count: number
}

/** Moyennes et avis publics d'une moto (retours validés uniquement). */
export interface IOwnerStats {
  count: number
  consumption: IAverage | null
  maintenanceCost: IAverage | null
  mileage: IAverage | null
  reviews: Array<
    Pick<IOwnerReport, '_id' | 'user' | 'mileage' | 'pros' | 'cons' | 'createdAt'>
  >
}
