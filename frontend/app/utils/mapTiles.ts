import type { MapItem } from '~/types/ride'
import { IGN_PHOTOS } from '~/utils/aerialPhotos'

export interface ITileSource {
  url: string
  attribution: string
}

const OSM_ATTRIBUTION = '&copy; OpenStreetMap'

/**
 * Street and satellite tiles from MapTiler when a key is set. Without a key,
 * streets fall back to OpenStreetMap, which has no satellite view, so the
 * satellite layer is null.
 */
export function baseTiles(maptilerKey: string): {
  streets: ITileSource
  satellite: ITileSource | null
} {
  if (!maptilerKey) {
    return {
      streets: {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: OSM_ATTRIBUTION
      },
      satellite: null
    }
  }
  const attribution = `&copy; MapTiler ${OSM_ATTRIBUTION}`
  return {
    streets: {
      url: `https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=${maptilerKey}`,
      attribution
    },
    satellite: {
      url: `https://api.maptiler.com/maps/satellite/256/{z}/{x}/{y}.jpg?key=${maptilerKey}`,
      attribution
    }
  }
}

/**
 * Base layers of the 3D ride map, the default one first. The dark and light ones
 * are the street map in shades of grey, coloured in rideMapStyle.
 */
export function mapBaseLayers(maptilerKey: string): MapItem[] {
  const { streets } = baseTiles(maptilerKey)
  return [
    {
      label: 'Satellite',
      id: 'satellite',
      icon: 'i-lucide-satellite',
      ...aerialTiles(maptilerKey)
    },
    { label: 'Plan', id: 'streets', icon: 'i-lucide-map', ...streets },
    { label: 'Sombre', id: 'dark', icon: 'i-lucide-moon', ...streets },
    { label: 'Clair', id: 'light', icon: 'i-lucide-sun', ...streets }
  ]
}

/**
 * Aerial photos for the 3D view: MapTiler when a key is set, otherwise the
 * free IGN photos, detailed in France and coarser elsewhere.
 */
export function aerialTiles(maptilerKey: string): ITileSource {
  return (
    baseTiles(maptilerKey).satellite ?? {
      url: `${IGN_PHOTOS}://{z}/{x}/{y}`,
      // Licence Ouverte : usage libre, en citant la source (un lien vers elle suffit)
      attribution:
        '<a href="https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO" target="_blank" rel="noopener">&copy; IGN</a>'
    }
  )
}

/** Elevation tiles (Terrarium encoding), free and without a key. */
export const TERRAIN_TILES: ITileSource & { smoothZoom: number } = {
  url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  attribution:
    'Relief : <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Tilezen Joerd</a>',
  smoothZoom: 12
}

/**
 * Vector tiles for the names drawn over the aerial photos (towns, mountain
 * passes, road numbers). Free, without a key, commercial use allowed. Their
 * attribution comes with the tiles.
 */
export const LABEL_TILES = {
  url: 'https://tiles.openfreemap.org/planet',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'
}
