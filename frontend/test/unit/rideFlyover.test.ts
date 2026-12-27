import { describe, expect, it } from 'vitest'
import type { IGeoJSON } from '~/types/ride'
import {
  buildRouteTrack,
  distanceBetween,
  flyoverDuration,
  flyoverZoom,
  headingAt,
  pointAt,
  turnTowards
} from '~/utils/rideFlyover'

const geom = (coordinates: number[][], type = 'LineString'): IGeoJSON => ({
  type: 'FeatureCollection',
  features: [{ type: 'Feature', geometry: { type, coordinates }, properties: {} }]
})

// Vers l'est puis vers le nord, le long de l'équateur (1° ≈ 111,2 km)
const track = buildRouteTrack(geom([[0, 0], [1, 0], [1, 1]]))!

describe('buildRouteTrack', () => {
  it('cumulates the distance along the route', () => {
    expect(track.distances[0]).toBe(0)
    expect(track.distances[1]! / 1000).toBeCloseTo(111.2, 1)
    expect(track.length / 1000).toBeCloseTo(222.4, 1)
  })

  it('drops repeated and invalid points', () => {
    const result = buildRouteTrack(geom([[0, 0], [0, 0], [NaN, 2], [], [1, 0]]))
    expect(result?.points).toEqual([[0, 0], [1, 0]])
  })

  it('returns null when there is no usable line', () => {
    expect(buildRouteTrack(null)).toBeNull()
    expect(buildRouteTrack(geom([[0, 0]]))).toBeNull()
    expect(buildRouteTrack(geom([[0, 0], [0, 0]]))).toBeNull()
    expect(buildRouteTrack(geom([[0, 0], [1, 0]], 'Point'))).toBeNull()
  })
})

describe('pointAt', () => {
  it('interpolates inside a segment', () => {
    const [lng, lat] = pointAt(track, track.distances[1]! / 2)
    expect(lng).toBeCloseTo(0.5)
    expect(lat).toBeCloseTo(0)
  })

  it('stays between the start and the end', () => {
    expect(pointAt(track, -50)).toEqual([0, 0])
    expect(pointAt(track, track.length + 50)).toEqual([1, 1])
  })
})

describe('headingAt', () => {
  it('follows the general direction of the road', () => {
    expect(headingAt(track, 0)).toBeCloseTo(90, 0)
    expect(headingAt(track, track.length)).toBeCloseTo(0, 0)
    expect(headingAt(track, track.distances[1]!)).toBeCloseTo(45, 0)
  })
})

describe('turnTowards', () => {
  it('takes the shortest way around north', () => {
    expect(turnTowards(350, 10, 0.5)).toBeCloseTo(0)
    expect(turnTowards(10, 350, 0.75)).toBeCloseTo(355)
  })
})

describe('flyover pace', () => {
  it('keeps short rides watchable and long rides short', () => {
    expect(flyoverDuration(2_000)).toBe(20)
    expect(flyoverDuration(500_000)).toBe(90)
    expect(flyoverZoom(2_000)).toBe(14.5)
    expect(flyoverZoom(500_000)).toBe(12)
  })
})

describe('distanceBetween', () => {
  it('is zero for the same point', () => {
    expect(distanceBetween([2, 48], [2, 48])).toBe(0)
  })
})
