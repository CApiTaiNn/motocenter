import { describe, expect, it } from 'vitest'
import { boundsOf, clusterPins } from '~/utils/ridePins'
import type { LngLat } from '~/utils/rideFlyover'

const pin = (id: string, point: LngLat) => ({ id, point })
const ids = (groups: { id: string }[][]) => groups.map((group) => group.map((p) => p.id))

describe('boundsOf', () => {
  it('returns the south-west and north-east corners', () => {
    expect(boundsOf([[-3, 48], [-4.5, 48.6], [-2, 47.5]])).toEqual([
      [-4.5, 47.5],
      [-2, 48.6]
    ])
  })
})

describe('clusterPins', () => {
  const lannion = pin('lannion', [-3.46, 48.73])
  const perros = pin('perros', [-3.44, 48.81])
  const quimper = pin('quimper', [-4.1, 48])

  it('groups the starts that would overlap on screen', () => {
    expect(ids(clusterPins([lannion, quimper, perros], 7))).toEqual([
      ['lannion', 'perros'],
      ['quimper']
    ])
  })

  it('separates them once the map is zoomed in', () => {
    expect(ids(clusterPins([lannion, quimper, perros], 11))).toEqual([
      ['lannion'],
      ['quimper'],
      ['perros']
    ])
  })

  it('keeps rides that share their start together at any zoom', () => {
    const twin = pin('twin', lannion.point)
    expect(ids(clusterPins([lannion, twin], 18))).toEqual([['lannion', 'twin']])
  })
})
