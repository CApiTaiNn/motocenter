import { describe, expect, it } from 'vitest'
import { mapBaseLayers } from '~/utils/mapTiles'
import { buildRideMapStyle, layerVisibility } from '~/utils/rideMapStyle'

const baseLayers = mapBaseLayers('')
const visible = (activeId: string) =>
  layerVisibility(baseLayers, activeId)
    .filter((layer) => layer.isVisible)
    .map((layer) => layer.id)

describe('layerVisibility', () => {
  it('shows one base layer, with the names only over the aerial photos', () => {
    expect(visible('satellite').filter((id) => id.startsWith('base-'))).toEqual([
      'base-satellite'
    ])
    expect(visible('satellite')).toContain('labels-town')
    expect(visible('streets')).toEqual(['base-streets'])
  })
})

describe('buildRideMapStyle', () => {
  it('has relief, unless the map is flat', () => {
    expect(buildRideMapStyle(baseLayers, 'satellite', false).terrain).toBeDefined()
    expect(buildRideMapStyle(baseLayers, 'satellite', true).terrain).toBeUndefined()
  })

  it('starts with the chosen base layer', () => {
    const { layers } = buildRideMapStyle(baseLayers, 'streets', false)
    const visibility = (id: string) => layers.find((layer) => layer.id === id)?.layout?.visibility
    expect(visibility('base-streets')).toBe('visible')
    expect(visibility('base-satellite')).toBe('none')
    expect(visibility('labels-town')).toBe('none')
  })
})
