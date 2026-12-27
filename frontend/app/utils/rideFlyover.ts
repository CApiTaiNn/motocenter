import type { IGeoJSON } from '~/types/ride'

// Calculs du survol 3D d'une balade, sans dépendance à la carte.

export type LngLat = [number, number]

export interface IRouteTrack {
  points: LngLat[]
  /** Distance en mètres depuis le départ, pour chaque point. */
  distances: number[]
  /** Longueur totale en mètres. */
  length: number
}

const EARTH_RADIUS_M = 6371008.8
const toRad = (deg: number) => (deg * Math.PI) / 180
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export const distanceBetween = (a: LngLat, b: LngLat): number => {
  const dLat = toRad(b[1] - a[1])
  const dLng = toRad(b[0] - a[0])
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Tracé de la balade avec ses distances cumulées, ou null s'il est inutilisable. */
export const buildRouteTrack = (
  geom: IGeoJSON | null | undefined
): IRouteTrack | null => {
  const line = geom?.features?.find((f) => f.geometry?.type === 'LineString')
  const points: LngLat[] = []
  const distances: number[] = []
  let length = 0

  for (const [lng, lat] of line?.geometry.coordinates ?? []) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue
    const point: LngLat = [lng as number, lat as number]
    const previous = points.at(-1)
    if (previous) {
      const step = distanceBetween(previous, point)
      if (step === 0) continue
      length += step
    }
    points.push(point)
    distances.push(length)
  }

  return points.length < 2 ? null : { points, distances, length }
}

/** Position sur le tracé à une distance donnée (bornée au départ et à l'arrivée). */
export const pointAt = (track: IRouteTrack, distance: number): LngLat => {
  const { points, distances, length } = track
  const target = clamp(distance, 0, length)

  // Recherche dichotomique du segment qui contient la distance
  let low = 0
  let high = points.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (distances[middle]! <= target) low = middle
    else high = middle
  }

  const from = points[low]!
  const to = points[high]!
  const ratio = (target - distances[low]!) / (distances[high]! - distances[low]!)
  return [from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio]
}

/**
 * Cap (0-360°) de la caméra : direction générale de la route autour de la
 * distance donnée, pour ne pas tourner à chaque petit virage.
 */
export const headingAt = (track: IRouteTrack, distance: number): number => {
  const reach = clamp(track.length * 0.025, 150, 1500)
  const from = pointAt(track, distance - reach)
  const to = pointAt(track, distance + reach)
  const dLng = toRad(to[0] - from[0])
  const y = Math.sin(dLng) * Math.cos(toRad(to[1]))
  const x =
    Math.cos(toRad(from[1])) * Math.sin(toRad(to[1])) -
    Math.sin(toRad(from[1])) * Math.cos(toRad(to[1])) * Math.cos(dLng)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

/** Rapproche un cap d'un autre par le chemin le plus court (358° → 2° passe par 0°). */
export const turnTowards = (from: number, to: number, ratio: number): number => {
  const delta = ((to - from + 540) % 360) - 180
  return (from + delta * ratio + 360) % 360
}

/** Durée du survol en secondes : plus la balade est longue, plus on va vite. */
export const flyoverDuration = (length: number): number =>
  clamp(15 + (length / 1000) * 0.8, 20, 90)

/** Zoom du survol : on prend de la hauteur sur les longues balades. */
export const flyoverZoom = (length: number): number =>
  clamp(15 - Math.log2(Math.max(length, 1) / 8000), 12, 14.5)
