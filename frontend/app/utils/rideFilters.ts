import { CalendarDate, Time } from '@internationalized/date'
import type { IFilterObject, IRide } from '~/types/ride'

/** Toggle buttons above the map. */
export interface IQuickFilters {
  short: boolean
  near: boolean
  favourites: boolean
  recent: boolean
  events: boolean
}

export const DEFAULT_RIDE_FILTERS: IFilterObject = {
  distance: [0, 9999],
  duration: [0, 99],
  title: '',
  type: [],
  startTown: [],
  endTown: [],
  date: null,
  time: null
}

export const DEFAULT_QUICK_FILTERS: IQuickFilters = {
  short: false,
  near: false,
  favourites: false,
  recent: false,
  events: false
}

const SHORT_RIDE_MAX_HOURS = 1.5
const NEAR_RIDE_MAX_KM = 50
const RECENT_RIDE_DAYS = 7
const FAVOURITES_LIMIT = 5

function sameDay(ride: IRide, date: NonNullable<IFilterObject['date']>) {
  if (!ride.date_event) return false
  const rideDate = new Date(ride.date_event)
  return (
    rideDate.getFullYear() === date.year &&
    rideDate.getMonth() + 1 === date.month &&
    rideDate.getDate() === date.day
  )
}

function sameTime(ride: IRide, time: NonNullable<IFilterObject['time']>) {
  if (!ride.hour_event) return false
  const [h, m] = ride.hour_event.split(':')
  const hour = h ? parseInt(h, 10) : 0
  const minute = m ? parseInt(m, 10) : 0
  if (isNaN(hour) || isNaN(minute)) return false
  return hour * 60 + minute === time.hour * 60 + time.minute
}

/**
 * Rides that match the filter panel, the search box and the quick filters.
 * "Favourites" also sorts by likes and keeps only the top 5.
 */
export function filterRides(
  rides: IRide[],
  filters: IFilterObject,
  search: string,
  quick: IQuickFilters,
  now: Date = new Date()
): IRide[] {
  const searchString = (search || filters.title || '').toLowerCase()
  const recentLimit = new Date(now)
  recentLimit.setDate(recentLimit.getDate() - RECENT_RIDE_DAYS)

  const matches = rides.filter((ride) => {
    if (!ride.title.toLowerCase().includes(searchString)) return false
    if (filters.startTown?.length && !filters.startTown.includes(ride.start_town)) return false
    if (filters.endTown?.length && !filters.endTown.includes(ride.end_town)) return false
    if (filters.type?.length && !filters.type.includes(ride.ride_type)) return false

    const [minDistance = 0, maxDistance = 9999] = filters.distance ?? []
    if (ride.distance < minDistance || ride.distance > maxDistance) return false
    const [minDuration = 0, maxDuration = 99] = filters.duration ?? []
    if (ride.duration < minDuration || ride.duration > maxDuration) return false

    if (quick.short && ride.duration > SHORT_RIDE_MAX_HOURS) return false
    if (quick.near && ride.distance > NEAR_RIDE_MAX_KM) return false
    if (quick.events && !ride.is_event) return false
    if (quick.recent && new Date(ride.createdAt) < recentLimit) return false

    if (filters.date && !sameDay(ride, filters.date)) return false
    if (filters.time && !sameTime(ride, filters.time)) return false
    return true
  })

  if (!quick.favourites) return matches
  return [...matches]
    .sort((a, b) => (b.like || 0) - (a.like || 0))
    .slice(0, FAVOURITES_LIMIT)
}

/** Filters as plain JSON: CalendarDate and Time objects do not survive JSON. */
export function serializeRideFilters(filters: IFilterObject): string {
  return JSON.stringify({
    ...filters,
    date: filters.date
      ? { year: filters.date.year, month: filters.date.month, day: filters.date.day }
      : null,
    time: filters.time
      ? { hour: filters.time.hour, minute: filters.time.minute }
      : null
  })
}

export function parseRideFilters(saved: string): IFilterObject {
  const parsed = JSON.parse(saved)
  if (parsed.date) {
    parsed.date = new CalendarDate(parsed.date.year, parsed.date.month, parsed.date.day)
  }
  if (parsed.time) {
    parsed.time = new Time(parsed.time.hour, parsed.time.minute)
  }
  return parsed
}
