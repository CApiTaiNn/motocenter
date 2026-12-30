import type { ComputedRef } from 'vue'
import { TERRAIN_TILES } from '~/utils/mapTiles'
import type { IRouteTrack } from '~/utils/rideFlyover'
import {
  BEND_CLASSES,
  SLOPE_CLASSES,
  bends,
  colorSections,
  readElevations,
  sampleRoute,
  sampleStep,
  slopes,
  type IRouteSection
} from '~/utils/rideProfile'

export type RouteColoring = 'slope' | 'bends' | 'plain'

const loadDemTile = async (z: number, x: number, y: number) => {
  const url = TERRAIN_TILES.url
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Tuile de relief ${z}/${x}/${y} indisponible`)
  // Les couleurs codent l'altitude : le navigateur ne doit pas les corriger
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none'
  })
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas indisponible')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, canvas.width, canvas.height).data
}

/** Couleur du tracé d'une balade : pente, virages ou couleur unie. */
export function useRouteColoring(
  track: ComputedRef<IRouteTrack | null>,
  plainColor: ComputedRef<string>
) {
  const chosen = ref<RouteColoring>('slope')
  const slopeState = ref<'loading' | 'ready' | 'error'>('loading')
  const slopeValues = shallowRef<number[]>([])

  const samples = computed(() => (track.value ? sampleRoute(track.value) : []))
  const step = computed(() => (track.value ? sampleStep(track.value.length) : 1))

  // La pente se calcule à partir des altitudes, à charger pour chaque balade
  watch(
    track,
    async (route) => {
      slopeState.value = 'loading'
      if (!route) return
      try {
        const elevations = await readElevations(samples.value, loadDemTile)
        if (track.value !== route) return // Une autre balade a été choisie entre-temps
        slopeValues.value = slopes(elevations, step.value)
        slopeState.value = 'ready'
      } catch (error) {
        if (track.value !== route) return
        console.error('Altitudes de la balade indisponibles:', error)
        slopeState.value = 'error'
      }
    },
    { immediate: true }
  )

  // Sans les altitudes, la pente est inconnue : le tracé reste uni
  const coloring = computed<RouteColoring>({
    get: () =>
      chosen.value === 'slope' && slopeState.value !== 'ready' ? 'plain' : chosen.value,
    set: (value) => (chosen.value = value)
  })

  const legend = computed(() => {
    if (coloring.value === 'slope') return SLOPE_CLASSES
    if (coloring.value === 'bends') return BEND_CLASSES
    return []
  })

  const sections = computed<IRouteSection[]>(() => {
    if (!track.value) return []
    if (coloring.value === 'slope')
      return colorSections(samples.value, slopeValues.value, SLOPE_CLASSES)
    if (coloring.value === 'bends')
      return colorSections(samples.value, bends(samples.value, step.value), BEND_CLASSES)
    return [{ color: plainColor.value, points: track.value.points }]
  })

  return { coloring, slopeState, legend, sections }
}
