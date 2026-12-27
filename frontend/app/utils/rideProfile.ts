import { pointAt, type IRouteTrack, type LngLat } from '~/utils/rideFlyover'

// Pente et sinuosité d'une balade, pour colorer son tracé dans la vue 3D.

export interface IRouteClass {
  label: string
  color: string
  /** Borne haute (exclue) de la classe ; la dernière n'en a pas. */
  below: number
}

/** Pente en %, dans le sens de la balade. */
export const SLOPE_CLASSES: IRouteClass[] = [
  { label: 'Forte descente', color: '#1d4ed8', below: -6 },
  { label: 'Descente', color: '#38bdf8', below: -2 },
  { label: 'Plat', color: '#fde047', below: 2 },
  { label: 'Montée', color: '#fb923c', below: 6 },
  { label: 'Forte montée', color: '#dc2626', below: Infinity }
]

/** Changements de direction cumulés, en degrés par kilomètre. */
export const BEND_CLASSES: IRouteClass[] = [
  { label: 'Droit', color: '#fef9c3', below: 150 },
  { label: 'Quelques virages', color: '#fbbf24', below: 350 },
  { label: 'Sinueux', color: '#f97316', below: 700 },
  { label: 'Très sinueux', color: '#be123c', below: Infinity }
]

export interface IRouteSection {
  color: string
  points: LngLat[]
}

const MAX_SAMPLES = 4000
const TILE_SIZE = 256
const MAX_TILES = 60
const DEM_ZOOM = 12

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** Pas régulier (en mètres) auquel la route est analysée. */
export const sampleStep = (length: number, minStep = 25): number =>
  length / Math.max(1, Math.round(length / Math.max(minStep, length / MAX_SAMPLES)))

/** Points régulièrement espacés, du départ à l'arrivée. */
export const sampleRoute = (track: IRouteTrack): LngLat[] => {
  const step = sampleStep(track.length)
  const count = Math.round(track.length / step)
  return Array.from({ length: count + 1 }, (_, i) => pointAt(track, i * step))
}

const average = (values: number[], from: number, to: number) => {
  const start = Math.max(0, from)
  const end = Math.min(values.length - 1, to)
  let sum = 0
  for (let i = start; i <= end; i++) sum += values[i]!
  return sum / (end - start + 1)
}

/**
 * Pente (%) à chaque point. Les altitudes sont lissées sur 500 m : le modèle de
 * terrain voit le talus ou le ravin à côté de la route, pas la route elle-même.
 */
export const slopes = (elevations: number[], step: number): number[] => {
  const reach = Math.max(1, Math.round(250 / step))
  const smooth = elevations.map((_, i) => average(elevations, i - reach, i + reach))
  return smooth.map((_, i) => {
    const from = Math.max(0, i - reach)
    const to = Math.min(smooth.length - 1, i + reach)
    return to === from
      ? 0
      : ((smooth[to]! - smooth[from]!) / ((to - from) * step)) * 100
  })
}

/** Sinuosité (°/km) à chaque point, mesurée sur les 600 m qui l'entourent. */
export const bends = (samples: LngLat[], step: number): number[] => {
  const headings = samples.slice(1).map((to, i) => {
    const from = samples[i]!
    const x = (to[0] - from[0]) * Math.cos((from[1] * Math.PI) / 180)
    return (Math.atan2(x, to[1] - from[1]) * 180) / Math.PI
  })
  const turns = samples.map((_, i) => {
    const before = headings[i - 1]
    const after = headings[i]
    if (before === undefined || after === undefined) return 0
    return Math.abs(((after - before + 540) % 360) - 180)
  })
  const reach = Math.max(1, Math.round(300 / step))
  return turns.map((_, i) => (average(turns, i - reach, i + reach) / step) * 1000)
}

export const classOf = (value: number, classes: IRouteClass[]): IRouteClass =>
  classes.find((c) => value < c.below) ?? classes.at(-1)!

/** Découpe la route en tronçons continus d'une même couleur. */
export const colorSections = (
  samples: LngLat[],
  values: number[],
  classes: IRouteClass[]
): IRouteSection[] => {
  const sections: IRouteSection[] = []
  for (let i = 0; i < samples.length - 1; i++) {
    const { color } = classOf((values[i]! + values[i + 1]!) / 2, classes)
    const current = sections.at(-1)
    if (current?.color === color) current.points.push(samples[i + 1]!)
    else sections.push({ color, points: [samples[i]!, samples[i + 1]!] })
  }
  return sections
}

/**
 * Amplification du relief : × 1,5 en montagne, davantage là où il est doux,
 * sinon une balade en Bretagne paraît plate.
 */
export const reliefExaggeration = (elevations: number[]): number => {
  if (!elevations.length) return 1.5
  let min = Infinity
  let max = -Infinity
  for (const e of elevations) {
    min = Math.min(min, e)
    max = Math.max(max, e)
  }
  return clamp(Math.round((900 / Math.max(max - min, 1)) * 2) / 2, 1.5, 5)
}

/** Altitude en mètres d'un pixel Terrarium. */
export const terrariumElevation = (r: number, g: number, b: number): number =>
  r * 256 + g + b / 256 - 32768

const toPixel = ([lng, lat]: LngLat, zoom: number) => {
  const size = TILE_SIZE * 2 ** zoom
  const sin = Math.sin((lat * Math.PI) / 180)
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size
  }
}

const tileKey = (x: number, y: number) =>
  `${Math.floor(x / TILE_SIZE)}/${Math.floor(y / TILE_SIZE)}`

/**
 * Altitude de chaque point. `loadTile` renvoie les pixels RGBA d'une tuile
 * Terrarium ; le zoom baisse sur les longues balades pour limiter les tuiles.
 */
export const readElevations = async (
  samples: LngLat[],
  loadTile: (z: number, x: number, y: number) => Promise<Uint8ClampedArray>
): Promise<number[]> => {
  let zoom = DEM_ZOOM
  let pixels = samples.map((p) => toPixel(p, zoom))
  let keys = new Set(pixels.map((p) => tileKey(p.x, p.y)))
  while (keys.size > MAX_TILES && zoom > 8) {
    zoom--
    pixels = samples.map((p) => toPixel(p, zoom))
    keys = new Set(pixels.map((p) => tileKey(p.x, p.y)))
  }

  const tiles = new Map(
    await Promise.all(
      [...keys].map(async (key) => {
        const [x, y] = key.split('/').map(Number) as [number, number]
        return [key, await loadTile(zoom, x, y)] as const
      })
    )
  )

  return pixels.map(({ x, y }) => {
    const data = tiles.get(tileKey(x, y))!
    const read = (px: number, py: number) => {
      const i = (py * TILE_SIZE + px) * 4
      return terrariumElevation(data[i]!, data[i + 1]!, data[i + 2]!)
    }
    // Interpolation entre les 4 pixels voisins, sans sortir de la tuile
    const left = clamp((x % TILE_SIZE) - 0.5, 0, TILE_SIZE - 1)
    const top = clamp((y % TILE_SIZE) - 0.5, 0, TILE_SIZE - 1)
    const x0 = Math.floor(left)
    const y0 = Math.floor(top)
    const x1 = Math.min(x0 + 1, TILE_SIZE - 1)
    const y1 = Math.min(y0 + 1, TILE_SIZE - 1)
    const upper = read(x0, y0) + (read(x1, y0) - read(x0, y0)) * (left - x0)
    const lower = read(x0, y1) + (read(x1, y1) - read(x0, y1)) * (left - x0)
    return upper + (lower - upper) * (top - y0)
  })
}
