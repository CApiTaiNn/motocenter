import type {
  ExpressionSpecification,
  LayerSpecification,
  RasterLayerSpecification,
  StyleSpecification,
  TerrainSpecification
} from 'maplibre-gl'
import type { MapItem } from '~/types/ride'
import { LABEL_TILES, TERRAIN_TILES } from '~/utils/mapTiles'

// Style de la carte 3D des balades : fonds de carte, relief, tracés et noms.

/** Relief amplifié, sans réglage : il se voit sans déformer la carte. */
export const TERRAIN: TerrainSpecification = { source: 'terrain', exaggeration: 2 }

/** Les autres fonds de carte ont déjà les noms dans leurs images. */
const LABELLED_BASE_LAYER = 'satellite'

/** Plan en gris ; un minimum plus fort que le maximum inverse clair et foncé. */
const BASE_PAINTS: Record<string, RasterLayerSpecification['paint']> = {
  dark: {
    'raster-saturation': -1,
    'raster-brightness-min': 0.9,
    'raster-brightness-max': 0.08
  },
  light: { 'raster-saturation': -1, 'raster-brightness-min': 0.35 }
}

const EMPTY = { type: 'FeatureCollection' as const, features: [] }
const FONT = ['Noto Sans Bold']

const demSource = (tileSize: number) => ({
  type: 'raster-dem' as const,
  tiles: [TERRAIN_TILES.url],
  encoding: 'terrarium' as const,
  tileSize,
  // Au-delà, le relief est interpolé : plus lisse, sans petites bosses
  maxzoom: TERRAIN_TILES.smoothZoom
})

/**
 * Noms posés sur les photos. Écrits par la carte et non dans l'image, ils
 * restent droits et face à la caméra malgré le relief. Du moins au plus
 * important : en cas de manque de place, le dernier l'emporte.
 */
const labelLayers = (): LayerSpecification[] => {
  const name: ExpressionSpecification = ['coalesce', ['get', 'name:fr'], ['get', 'name']]
  const halo = {
    'text-color': '#ffffff',
    'text-halo-color': 'rgba(0, 0, 0, 0.8)',
    'text-halo-width': 1.5
  }
  const place = (kind: string, minzoom: number, size: number): LayerSpecification => ({
    id: `labels-${kind}`,
    type: 'symbol',
    source: 'labels',
    'source-layer': 'place',
    minzoom,
    filter: ['==', ['get', 'class'], kind],
    layout: {
      'text-field': name,
      'text-font': FONT,
      'text-size': size,
      'text-max-width': 8,
      'symbol-sort-key': ['get', 'rank']
    },
    paint: halo
  })

  return [
    place('hamlet', 13, 11),
    {
      id: 'labels-roads',
      type: 'symbol',
      source: 'labels',
      'source-layer': 'transportation_name',
      minzoom: 10,
      filter: ['has', 'ref'],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 350,
        'text-field': ['get', 'ref'],
        'text-font': FONT,
        'text-size': 11,
        'text-rotation-alignment': 'viewport',
        'text-pitch-alignment': 'viewport'
      },
      paint: { ...halo, 'text-color': '#fde68a' }
    },
    place('village', 10, 12),
    {
      id: 'labels-passes',
      type: 'symbol',
      source: 'labels',
      'source-layer': 'mountain_peak',
      minzoom: 10,
      filter: ['all', ['==', ['get', 'class'], 'saddle'], ['<=', ['get', 'rank'], 2]],
      layout: {
        'text-field': [
          'case',
          ['has', 'ele'],
          ['concat', name, '\n', ['get', 'ele'], ' m'],
          name
        ],
        'text-font': FONT,
        'text-size': 12
      },
      paint: { ...halo, 'text-color': '#bae6fd' }
    },
    place('town', 7, 13),
    place('city', 4, 16)
  ]
}

const width = (base: number) =>
  ['interpolate', ['linear'], ['zoom'], 7, base, 14, base + 3] as const

const line = (source: string, id: string, paint: object) =>
  ({
    id,
    type: 'line',
    source,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint
  }) as LayerSpecification

/** Visibilité de chaque couche selon le fond de carte choisi. */
export const layerVisibility = (
  baseLayers: MapItem[],
  activeId: string
): { id: string; isVisible: boolean }[] => [
  ...baseLayers.map(({ id }) => ({ id: `base-${id}`, isVisible: id === activeId })),
  ...labelLayers().map(({ id }) => ({ id, isVisible: activeId === LABELLED_BASE_LAYER }))
]

export const buildRideMapStyle = (
  baseLayers: MapItem[],
  activeId: string,
  isFlat: boolean
): StyleSpecification => {
  const style: StyleSpecification = {
    version: 8,
    glyphs: LABEL_TILES.glyphs,
    sources: {
      ...Object.fromEntries(
        baseLayers.map(({ id, url, attribution }) => [
          `base-${id}`,
          { type: 'raster' as const, tiles: [url], tileSize: 256, maxzoom: 19, attribution }
        ])
      ),
      terrain: { ...demSource(256), attribution: TERRAIN_TILES.attribution },
      // MapLibre veut une source à part pour l'ombrage. Il double la taille de celle
      // du relief : à 512, les deux utilisent les mêmes tuiles, chargées une seule fois
      shading: demSource(512),
      labels: { type: 'vector', url: LABEL_TILES.url },
      rides: { type: 'geojson', data: EMPTY },
      route: { type: 'geojson', data: EMPTY }
    },
    layers: [
      ...baseLayers.map(
        ({ id }) =>
          ({
            id: `base-${id}`,
            type: 'raster',
            source: `base-${id}`,
            paint: BASE_PAINTS[id] ?? {}
          }) as LayerSpecification
      ),
      {
        id: 'shading',
        type: 'hillshade',
        source: 'shading',
        paint: {
          'hillshade-exaggeration': 0.3,
          'hillshade-shadow-color': '#1e1b2e',
          'hillshade-highlight-color': 'rgba(255, 255, 255, 0.35)'
        }
      },
      line('rides', 'rides-outline', { 'line-color': '#ffffff', 'line-width': width(5) }),
      line('rides', 'rides', { 'line-color': ['get', 'color'], 'line-width': width(3) }),
      line('route', 'route-outline', { 'line-color': '#18181b', 'line-width': width(8) }),
      line('route', 'route', { 'line-color': ['get', 'color'], 'line-width': width(4) }),
      ...labelLayers()
    ],
    sky: {
      'sky-color': '#6fa8dc',
      'horizon-color': '#dcebf7',
      'fog-color': '#dcebf7',
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.85
    }
  }

  if (!isFlat) style.terrain = TERRAIN
  for (const { id, isVisible } of layerVisibility(baseLayers, activeId)) {
    const layer = style.layers.find((l) => l.id === id)!
    layer.layout = { ...layer.layout, visibility: isVisible ? 'visible' : 'none' }
  }
  return style
}
