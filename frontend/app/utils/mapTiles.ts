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

/**
 * Aerial photos for the 3D view: MapTiler when a key is set, otherwise the
 * free IGN photos, which only cover France.
 */
export function aerialTiles(maptilerKey: string): ITileSource {
  return (
    baseTiles(maptilerKey).satellite ?? {
      url:
        'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0' +
        '&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg' +
        '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
      attribution: '&copy; IGN'
    }
  )
}

/** Elevation tiles (Terrarium encoding), free and without a key. */
export const TERRAIN_TILES: ITileSource & { maxZoom: number } = {
  url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  attribution:
    'Relief : <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Tilezen Joerd</a>',
  maxZoom: 15
}
