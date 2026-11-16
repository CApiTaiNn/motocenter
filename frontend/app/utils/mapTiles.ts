import type { MapItem } from '~/types/ride'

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

/** Base layers offered in the map's layer picker. Satellite needs a MapTiler key. */
export function mapBaseLayers(maptilerKey: string): MapItem[] {
  const tiles = baseTiles(maptilerKey)
  return [
    { label: 'Par défaut', id: 'default', icon: 'i-lucide-map', ...tiles.streets },
    {
      label: 'OSM',
      id: 'osm',
      icon: 'i-lucide-earth',
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; OSM'
    },
    ...(tiles.satellite
      ? [{ label: 'Satellite', id: 'satellite', icon: 'i-lucide-satellite', ...tiles.satellite }]
      : []),
    {
      label: 'Sombre',
      id: 'dark',
      icon: 'i-lucide-moon',
      url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      attribution: '&copy; CartoDB'
    },
    {
      label: 'Clair',
      id: 'clair',
      icon: 'i-lucide-sun',
      url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      attribution: '&copy; CartoDB'
    }
  ]
}
