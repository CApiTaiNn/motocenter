import { describe, expect, it, vi } from 'vitest'
import { buildRouteTrack, type LngLat } from '~/utils/rideFlyover'
import {
  BEND_CLASSES,
  SLOPE_CLASSES,
  bends,
  classOf,
  colorSections,
  readElevations,
  reliefExaggeration,
  sampleRoute,
  sampleStep,
  slopes,
  terrariumElevation
} from '~/utils/rideProfile'

const trackOf = (coordinates: number[][]) =>
  buildRouteTrack({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: {} }
    ]
  })!

const bendsOf = (coordinates: number[][]) => {
  const track = trackOf(coordinates)
  return bends(sampleRoute(track), sampleStep(track.length))
}

describe('sampleRoute', () => {
  it('goes from the start to the end at a regular step', () => {
    const track = trackOf([[0, 0], [0.01, 0], [0.01, 0.01]])
    const samples = sampleRoute(track)
    expect(samples[0]).toEqual([0, 0])
    expect(samples.at(-1)![1]).toBeCloseTo(0.01, 9)
    expect(sampleStep(track.length)).toBeCloseTo(25, 0)
  })

  it('caps the number of points on long rides', () => {
    expect(sampleRoute(trackOf([[0, 0], [10, 0]])).length).toBeLessThanOrEqual(4001)
  })
})

describe('slopes', () => {
  const climb = Array.from({ length: 100 }, (_, i) => i * 2) // 2 m tous les 25 m

  it('gives the climb in percent, negative downhill', () => {
    expect(slopes(climb, 25)[50]).toBeCloseTo(8)
    expect(slopes([...climb].reverse(), 25)[50]).toBeCloseTo(-8)
  })

  it('is zero on flat ground and on a single point', () => {
    expect(slopes([5, 5, 5], 25)).toEqual([0, 0, 0])
    expect(slopes([5], 25)).toEqual([0])
  })
})

describe('bends', () => {
  it('is zero on a straight road', () => {
    expect(Math.max(...bendsOf([[2, 47], [2, 47.02]]))).toBeCloseTo(0, 3)
  })

  it('classes hairpins as very winding', () => {
    // Lacets de 200 m
    const hairpins = Array.from({ length: 20 }, (_, i) => [
      6 + (i % 2) * 0.0025,
      45 + i * 0.0003
    ])
    const values = bendsOf(hairpins)
    expect(classOf(values[Math.floor(values.length / 2)]!, BEND_CLASSES).label).toBe(
      'Très sinueux'
    )
  })
})

describe('colorSections', () => {
  it('merges neighbours of the same colour and keeps the line continuous', () => {
    const samples: LngLat[] = [[0, 0], [1, 0], [2, 0], [3, 0]]
    const sections = colorSections(samples, [0, 0, 20, 20], SLOPE_CLASSES)
    expect(sections.map((s) => s.points.length)).toEqual([2, 3])
    expect(sections[0]!.points.at(-1)).toEqual(sections[1]!.points[0])
  })
})

describe('reliefExaggeration', () => {
  it('amplifies gentle rides more than mountain ones', () => {
    expect(reliefExaggeration([1400, 2640])).toBe(1.5)
    expect(reliefExaggeration([30, 260])).toBe(4)
    expect(reliefExaggeration([10, 10])).toBe(5)
    expect(reliefExaggeration([])).toBe(1.5)
  })
})

describe('readElevations', () => {
  it('decodes Terrarium pixels', () => {
    expect(terrariumElevation(128, 0, 0)).toBe(0)
    expect(terrariumElevation(130, 10, 128)).toBe(522.5)
  })

  it('loads each tile once and reads the altitude', async () => {
    const tile = new Uint8ClampedArray(256 * 256 * 4)
    for (let i = 0; i < tile.length; i += 4) tile.set([129, 44, 0, 255], i)
    const load = vi.fn(async () => tile)
    const result = await readElevations([[2.001, 47.001], [2.002, 47.002]], load)
    expect(result).toEqual([300, 300])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('uses fewer, larger tiles on long rides', async () => {
    const load = vi.fn(async () => new Uint8ClampedArray(256 * 256 * 4))
    await readElevations(sampleRoute(trackOf([[-4, 48], [7, 44]])), load)
    expect(load.mock.calls.length).toBeLessThanOrEqual(60)
  })
})
