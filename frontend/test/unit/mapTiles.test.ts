import { describe, expect, it } from 'vitest'
import { aerialTiles, baseTiles, mapBaseLayers } from '~/utils/mapTiles'

describe('baseTiles', () => {
  it('falls back to OpenStreetMap with no satellite view when there is no key', () => {
    const tiles = baseTiles('')
    expect(tiles.streets.url).toContain('tile.openstreetmap.org')
    expect(tiles.satellite).toBeNull()
  })

  it('uses MapTiler with the key when one is set', () => {
    const tiles = baseTiles('abc')
    expect(tiles.streets.url).toContain('api.maptiler.com')
    expect(tiles.streets.url).toContain('key=abc')
    expect(tiles.satellite?.url).toContain('key=abc')
  })
})

describe('aerialTiles', () => {
  it('uses the free IGN photos without a key, MapTiler with one', () => {
    expect(aerialTiles('').url).toContain('data.geopf.fr')
    expect(aerialTiles('abc')).toEqual(baseTiles('abc').satellite)
  })
})

describe('mapBaseLayers', () => {
  it('offers satellite only with a MapTiler key', () => {
    expect(mapBaseLayers('').map((l) => l.id)).toEqual(['default', 'osm', 'dark', 'clair'])
    expect(mapBaseLayers('abc').map((l) => l.id)).toEqual([
      'default',
      'osm',
      'satellite',
      'dark',
      'clair'
    ])
  })
})
