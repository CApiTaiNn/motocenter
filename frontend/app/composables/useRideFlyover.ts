import type { Map as MapLibreMap } from 'maplibre-gl'
import type { ComputedRef } from 'vue'
import {
  flyoverDuration,
  flyoverZoom,
  headingAt,
  pointAt,
  turnTowards,
  type IRouteTrack,
  type LngLat
} from '~/utils/rideFlyover'

const APPROACH_MS = 1800
const FLYOVER_PITCH = 62

/**
 * Survol animé d'une balade : la caméra suit la route du départ à l'arrivée.
 * Sur la carte à plat, elle la suit vue du dessus, le nord en haut.
 */
export function useRideFlyover(
  getMap: () => MapLibreMap | null,
  track: ComputedRef<IRouteTrack | null>,
  isFlat: () => boolean
) {
  const isPlaying = ref(false)
  const progress = ref(0) // Distance parcourue, en mètres

  // Caméra, lissée d'une image à l'autre
  let frame = 0
  let approachTimer: ReturnType<typeof setTimeout> | undefined
  let lastTime = 0
  let bearing = 0
  let elevation = 0

  const headingOf = (route: IRouteTrack, distance: number) =>
    isFlat() ? 0 : headingAt(route, distance)
  const cameraPitch = () => (isFlat() ? 0 : FLYOVER_PITCH)
  const groundAt = (point: LngLat) => getMap()?.queryTerrainElevation(point) ?? elevation

  const moveCamera = (route: IRouteTrack) => {
    getMap()?.jumpTo({
      center: pointAt(route, progress.value),
      bearing,
      elevation,
      pitch: cameraPitch(),
      zoom: flyoverZoom(route.length)
    })
  }

  const pause = () => {
    if (!isPlaying.value) return
    isPlaying.value = false
    cancelAnimationFrame(frame)
    clearTimeout(approachTimer)
    getMap()?.stop()
    getMap()?.setCenterClampedToGround(true)
  }

  const animate = (time: number) => {
    const route = track.value
    if (!isPlaying.value || !route) return
    // Plafonné : après un passage en arrière-plan, on reprend sans faire de bond
    const elapsed = Math.min(Math.max(time - lastTime, 0) / 1000, 0.1)
    lastTime = time

    progress.value = Math.min(
      route.length,
      progress.value + (route.length / flyoverDuration(route.length)) * elapsed
    )

    bearing = turnTowards(
      bearing,
      headingOf(route, progress.value),
      1 - Math.exp(-elapsed * 1.5)
    )
    elevation +=
      (groundAt(pointAt(route, progress.value)) - elevation) * (1 - Math.exp(-elapsed * 3))
    moveCamera(route)

    if (progress.value >= route.length) pause()
    else frame = requestAnimationFrame(animate)
  }

  const play = () => {
    const map = getMap()
    const route = track.value
    if (!map || !route || isPlaying.value) return
    if (progress.value >= route.length) progress.value = 0
    isPlaying.value = true

    // La caméra rejoint la route, puis la suit
    const start = pointAt(route, progress.value)
    bearing = headingOf(route, progress.value)
    map.easeTo({
      center: start,
      bearing,
      pitch: cameraPitch(),
      zoom: flyoverZoom(route.length),
      duration: APPROACH_MS
    })
    approachTimer = setTimeout(() => {
      elevation = groundAt(start)
      map.setCenterClampedToGround(false)
      lastTime = performance.now()
      frame = requestAnimationFrame(animate)
    }, APPROACH_MS)
  }

  const seek = (distance: number) => {
    const route = track.value
    if (!route) return
    pause()
    progress.value = distance
    bearing = headingOf(route, distance)
    elevation = groundAt(pointAt(route, distance))
    moveCamera(route)
  }

  // Une autre balade : on repart de son départ
  watch(track, () => {
    pause()
    progress.value = 0
  })
  onBeforeUnmount(pause)

  return { isPlaying, progress, play, pause, seek }
}
