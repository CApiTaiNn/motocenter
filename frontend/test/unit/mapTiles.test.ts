import { describe, expect, it } from 'vitest'
import { IGN_PHOTOS } from '~/utils/aerialPhotos'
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
    expect(aerialTiles('').url).toContain(IGN_PHOTOS)
    expect(aerialTiles('abc')).toEqual(baseTiles('abc').satellite)
  })
})

describe('mapBaseLayers', () => {
  it('offers the same layers with or without a key, satellite first', () => {
    const ids = ['satellite', 'streets', 'dark', 'light']
    expect(mapBaseLayers('').map((l) => l.id)).toEqual(ids)
    expect(mapBaseLayers('abc').map((l) => l.id)).toEqual(ids)
  })
})
