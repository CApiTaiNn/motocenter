import { describe, expect, it } from 'vitest'
import { CalendarDate, Time } from '@internationalized/date'
import type { IRide } from '~/types/ride'
import {
  DEFAULT_QUICK_FILTERS,
  DEFAULT_RIDE_FILTERS,
  filterRides,
  parseRideFilters,
  serializeRideFilters
} from '~/utils/rideFilters'

const NOW = new Date('2026-06-15T12:00:00')

function ride(overrides: Partial<IRide>): IRide {
  return {
    _id: 'id',
    title: 'Balade',
    distance: 100,
    duration: 2,
    start_town: 'Brest',
    end_town: 'Quimper',
    ride_type: 'Côtière',
    like: 0,
    is_event: false,
    date_event: '',
    hour_event: '',
    createdAt: '2026-01-01T00:00:00',
    ...overrides
  } as IRide
}

const ids = (rides: IRide[]) => rides.map((r) => r._id)
const filter = (
  rides: IRide[],
  filters: Partial<typeof DEFAULT_RIDE_FILTERS> = {},
  search = '',
  quick: Partial<typeof DEFAULT_QUICK_FILTERS> = {}
) =>
  filterRides(
    rides,
    { ...DEFAULT_RIDE_FILTERS, ...filters },
    search,
    { ...DEFAULT_QUICK_FILTERS, ...quick },
    NOW
  )

describe('filterRides', () => {
  it('keeps every ride with the default filters', () => {
    const rides = [ride({ _id: 'a' }), ride({ _id: 'b' })]
    expect(ids(filter(rides))).toEqual(['a', 'b'])
  })

  it('matches the search box case-insensitively, before the panel title', () => {
    const rides = [ride({ _id: 'a', title: 'Tour des Abers' }), ride({ _id: 'b', title: 'Crozon' })]
    expect(ids(filter(rides, { title: 'crozon' }, 'ABERS'))).toEqual(['a'])
    expect(ids(filter(rides, { title: 'crozon' }))).toEqual(['b'])
  })

  it('filters by start town, end town and type', () => {
    const rides = [
      ride({ _id: 'a', start_town: 'Brest', end_town: 'Morlaix', ride_type: 'Montagne' }),
      ride({ _id: 'b', start_town: 'Rennes' })
    ]
    expect(ids(filter(rides, { startTown: ['Brest'] }))).toEqual(['a'])
    expect(ids(filter(rides, { endTown: ['Quimper'] }))).toEqual(['b'])
    expect(ids(filter(rides, { type: ['Montagne'] }))).toEqual(['a'])
  })

  it('keeps rides inside the distance and duration sliders, bounds included', () => {
    const rides = [
      ride({ _id: 'short', distance: 20, duration: 0.5 }),
      ride({ _id: 'edge', distance: 80, duration: 3 }),
      ride({ _id: 'long', distance: 300, duration: 6 })
    ]
    expect(ids(filter(rides, { distance: [20, 80] }))).toEqual(['short', 'edge'])
    expect(ids(filter(rides, { duration: [1, 3] }))).toEqual(['edge'])
  })

  it('applies the quick filters', () => {
    const rides = [
      ride({ _id: 'short', duration: 1.5, distance: 50 }),
      ride({ _id: 'long', duration: 3, distance: 120 }),
      ride({ _id: 'event', is_event: true }),
      ride({ _id: 'new', createdAt: '2026-06-10T00:00:00' })
    ]
    expect(ids(filter(rides, {}, '', { short: true }))).toEqual(['short'])
    expect(ids(filter(rides, {}, '', { near: true }))).toEqual(['short'])
    expect(ids(filter(rides, {}, '', { events: true }))).toEqual(['event'])
    expect(ids(filter(rides, {}, '', { recent: true }))).toEqual(['new'])
  })

  it('keeps the 5 most liked rides for "coups de coeur"', () => {
    const rides = [0, 7, 3, 9, 1, 5, 2].map((like) => ride({ _id: `like-${like}`, like }))
    expect(ids(filter(rides, {}, '', { favourites: true }))).toEqual([
      'like-9',
      'like-7',
      'like-5',
      'like-3',
      'like-2'
    ])
  })

  it('matches the event date and hour exactly', () => {
    const rides = [
      ride({ _id: 'match', date_event: '2026-07-14T09:00:00', hour_event: '09:30' }),
      ride({ _id: 'other-hour', date_event: '2026-07-14T09:00:00', hour_event: '10:00' }),
      ride({ _id: 'no-date' })
    ]
    const date = new CalendarDate(2026, 7, 14)
    expect(ids(filter(rides, { date }))).toEqual(['match', 'other-hour'])
    expect(ids(filter(rides, { date, time: new Time(9, 30) }))).toEqual(['match'])
  })

  it('drops rides with an unreadable hour when an hour is set', () => {
    const rides = [ride({ _id: 'bad', hour_event: 'midi' })]
    expect(filter(rides, { time: new Time(12, 0) })).toEqual([])
  })
})

describe('serializeRideFilters / parseRideFilters', () => {
  it('round-trips the date and time as CalendarDate and Time', () => {
    const filters = {
      ...DEFAULT_RIDE_FILTERS,
      title: 'abers',
      date: new CalendarDate(2026, 7, 14),
      time: new Time(9, 30)
    }
    const parsed = parseRideFilters(serializeRideFilters(filters))
    expect(parsed.title).toBe('abers')
    expect(parsed.date).toBeInstanceOf(CalendarDate)
    expect(parsed.date?.compare(filters.date)).toBe(0)
    expect(parsed.time).toBeInstanceOf(Time)
    expect(parsed.time?.compare(filters.time)).toBe(0)
  })

  it('keeps empty date and time as null', () => {
    const parsed = parseRideFilters(serializeRideFilters(DEFAULT_RIDE_FILTERS))
    expect(parsed.date).toBeNull()
    expect(parsed.time).toBeNull()
  })
})
