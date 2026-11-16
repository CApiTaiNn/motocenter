import { describe, expect, it } from 'vitest'
import type { IRide } from '~/types/ride'
import {
  RIDE_LENGTH_COLOR_SCALE,
  buildRideColorMap,
  getMax,
  getUniqueValues,
  getWeightByZoom
} from '~/utils/ride'

const ride = (fields: Partial<IRide>) => fields as IRide

describe('getUniqueValues', () => {
  it('returns sorted values without duplicates or blanks', () => {
    const rides = [
      ride({ start_town: 'Quimper' }),
      ride({ start_town: 'Brest' }),
      ride({ start_town: 'Quimper' }),
      ride({ start_town: '' })
    ]
    expect(getUniqueValues(rides, 'start_town')).toEqual(['Brest', 'Quimper'])
  })
})

describe('getMax', () => {
  it('returns the highest value, or 0 for no rides', () => {
    expect(getMax([ride({ distance: 12 }), ride({ distance: 140 })], 'distance')).toBe(140)
    expect(getMax([], 'distance')).toBe(0)
  })
})

describe('buildRideColorMap', () => {
  it('colours rides from shortest (green) to longest (red) by rank', () => {
    const rides = [40, 10, 30, 20].map((distance) => ride({ _id: `d${distance}`, distance }))
    expect(buildRideColorMap(rides)).toEqual({
      d10: RIDE_LENGTH_COLOR_SCALE[0],
      d20: RIDE_LENGTH_COLOR_SCALE[1],
      d30: RIDE_LENGTH_COLOR_SCALE[2],
      d40: RIDE_LENGTH_COLOR_SCALE[3]
    })
  })

  it('gives a single ride the first colour', () => {
    expect(buildRideColorMap([ride({ _id: 'only', distance: 500 })])).toEqual({
      only: RIDE_LENGTH_COLOR_SCALE[0]
    })
  })
})

describe('getWeightByZoom', () => {
  it('draws thicker lines as the map zooms in', () => {
    expect([5, 8, 12, 15].map(getWeightByZoom)).toEqual([3, 5, 7, 9])
  })
})
