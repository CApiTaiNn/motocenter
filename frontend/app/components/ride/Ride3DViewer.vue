<script setup lang="ts">
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
  StyleSpecification
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { IRide } from '~/types/ride'
import { aerialTiles, baseTiles, TERRAIN_TILES } from '~/utils/mapTiles'
import { RIDE_FALLBACK_COLOR } from '~/utils/ride'
import {
  buildRouteTrack,
  distanceBetween,
  flyoverDuration,
  flyoverZoom,
  headingAt,
  pointAt,
  turnTowards,
  type LngLat
} from '~/utils/rideFlyover'
import {
  BEND_CLASSES,
  SLOPE_CLASSES,
  bends,
  colorSections,
  readElevations,
  reliefExaggeration,
  sampleRoute,
  sampleStep,
  slopes,
  type IRouteSection
} from '~/utils/rideProfile'

interface IProps {
  ride: IRide
  color?: string
}

const props = withDefaults(defineProps<IProps>(), {
  color: RIDE_FALLBACK_COLOR
})
const emit = defineEmits<{ close: [] }>()

type RouteColoring = 'slope' | 'bends' | 'plain'

const RELIEF_MIN = 1
const RELIEF_MAX = 6
const FLYOVER_PITCH = 62
const APPROACH_MS = 1800

const { maptilerKey } = useRuntimeConfig().public
const track = buildRouteTrack(props.ride.geom)

const container = ref<HTMLElement | null>(null)
const isReady = ref(false)
const errorMessage = ref(
  track ? '' : "Le tracé de cette balade ne permet pas de l'afficher en 3D."
)
const basemap = ref<'aerial' | 'streets'>('aerial')
const isPlaying = ref(false)
const relief = ref(1.5) // Amplification du relief
const coloring = ref<RouteColoring>('slope')
const elevationState = ref<'loading' | 'ready' | 'error'>('loading')
const progress = ref(0) // Distance parcourue par le survol, en mètres

const km = (meters: number) =>
  (meters / 1000).toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })

const samples = track ? sampleRoute(track) : []
const step = track ? sampleStep(track.length) : 1
let slopeValues: number[] = []
let isReliefChosen = false

const colorings = computed(() => [
  {
    value: 'slope' as const,
    label: 'Pente',
    disabled: elevationState.value !== 'ready'
  },
  { value: 'bends' as const, label: 'Virages', disabled: false },
  { value: 'plain' as const, label: 'Uni', disabled: false }
])
// Sans les altitudes, la pente est inconnue : le tracé reste uni
const activeColoring = computed<RouteColoring>(() =>
  coloring.value === 'slope' && elevationState.value !== 'ready'
    ? 'plain'
    : coloring.value
)
const legend = computed(() => {
  if (activeColoring.value === 'slope') return SLOPE_CLASSES
  if (activeColoring.value === 'bends') return BEND_CLASSES
  return []
})

const routeSections = (): IRouteSection[] => {
  if (activeColoring.value === 'slope')
    return colorSections(samples, slopeValues, SLOPE_CLASSES)
  if (activeColoring.value === 'bends')
    return colorSections(samples, bends(samples, step), BEND_CLASSES)
  return [{ color: props.color, points: track?.points ?? [] }]
}

const routeData = () => ({
  type: 'FeatureCollection' as const,
  features: routeSections().map(({ color, points }) => ({
    type: 'Feature' as const,
    properties: { color },
    geometry: { type: 'LineString' as const, coordinates: points }
  }))
})

// Instances MapLibre : hors réactivité, Vue ne doit pas les observer
let map: MapLibreMap | null = null
let rider: Marker | null = null
let isUnmounted = false

// Caméra du survol, lissée d'une image à l'autre
let frame = 0
let approachTimer: ReturnType<typeof setTimeout> | undefined
let lastTime = 0
let bearing = 0
let elevation = 0

const buildStyle = (): StyleSpecification => {
  const aerial = aerialTiles(maptilerKey)
  const { streets } = baseTiles(maptilerKey)

  return {
    version: 8,
    sources: {
      aerial: {
        type: 'raster',
        tiles: [aerial.url],
        tileSize: 256,
        maxzoom: 19,
        attribution: aerial.attribution
      },
      streets: {
        type: 'raster',
        tiles: [streets.url],
        tileSize: 256,
        maxzoom: 19,
        attribution: streets.attribution
      },
      terrain: {
        type: 'raster-dem',
        tiles: [TERRAIN_TILES.url],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: TERRAIN_TILES.maxZoom,
        attribution: TERRAIN_TILES.attribution
      },
      route: {
        type: 'geojson',
        data: routeData()
      },
      // Source à part : partagée avec le relief, l'ombrage perdrait en netteté
      shading: {
        type: 'raster-dem',
        tiles: [TERRAIN_TILES.url],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: TERRAIN_TILES.maxZoom
      }
    },
    layers: [
      { id: 'aerial', type: 'raster', source: 'aerial' },
      {
        id: 'streets',
        type: 'raster',
        source: 'streets',
        layout: { visibility: 'none' }
      },
      {
        id: 'shading',
        type: 'hillshade',
        source: 'shading',
        paint: {
          'hillshade-exaggeration': 0.5,
          'hillshade-shadow-color': '#1e1b2e',
          'hillshade-highlight-color': 'rgba(255, 255, 255, 0.35)'
        }
      },
      {
        id: 'route-outline',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#18181b', 'line-width': 10 }
      },
      {
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 6 }
      }
    ],
    terrain: { source: 'terrain', exaggeration: relief.value },
    sky: {
      'sky-color': '#6fa8dc',
      'horizon-color': '#dcebf7',
      'fog-color': '#dcebf7',
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.85
    }
  }
}

const createLabel = (text: string) => {
  const label = document.createElement('div')
  label.className =
    'rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white'
  label.textContent = text
  return label
}

const createRider = () => {
  const dot = document.createElement('div')
  dot.className = 'size-5 rounded-full border-3 border-white shadow-lg'
  dot.style.backgroundColor = props.color
  return dot
}

const groundAt = (point: LngLat) =>
  map?.queryTerrainElevation(point) ?? elevation

const moveRider = () => {
  if (track) rider?.setLngLat(pointAt(track, progress.value))
}

const moveCamera = () => {
  if (!map || !track) return
  map.jumpTo({
    center: pointAt(track, progress.value),
    bearing,
    elevation,
    pitch: FLYOVER_PITCH,
    zoom: flyoverZoom(track.length)
  })
}

const pause = () => {
  if (!isPlaying.value) return
  isPlaying.value = false
  cancelAnimationFrame(frame)
  clearTimeout(approachTimer)
  map?.stop()
  map?.setCenterClampedToGround(true)
}

const animate = (time: number) => {
  if (!isPlaying.value || !track) return
  // Plafonné : après un passage en arrière-plan, on reprend sans faire de bond
  const elapsed = Math.min(Math.max(time - lastTime, 0) / 1000, 0.1)
  lastTime = time

  progress.value = Math.min(
    track.length,
    progress.value + (track.length / flyoverDuration(track.length)) * elapsed
  )

  bearing = turnTowards(
    bearing,
    headingAt(track, progress.value),
    1 - Math.exp(-elapsed * 1.5)
  )
  elevation +=
    (groundAt(pointAt(track, progress.value)) - elevation) *
    (1 - Math.exp(-elapsed * 3))

  moveRider()
  moveCamera()

  if (progress.value >= track.length) pause()
  else frame = requestAnimationFrame(animate)
}

const play = () => {
  if (!map || !track || !isReady.value) return
  if (progress.value >= track.length) progress.value = 0

  isPlaying.value = true
  moveRider()

  // La caméra rejoint la route, puis la suit
  const start = pointAt(track, progress.value)
  bearing = headingAt(track, progress.value)
  map.easeTo({
    center: start,
    bearing,
    pitch: FLYOVER_PITCH,
    zoom: flyoverZoom(track.length),
    duration: APPROACH_MS
  })
  approachTimer = setTimeout(() => {
    elevation = groundAt(start)
    map?.setCenterClampedToGround(false)
    lastTime = performance.now()
    frame = requestAnimationFrame(animate)
  }, APPROACH_MS)
}

const seek = (value: number | number[] | undefined) => {
  if (!track || typeof value !== 'number') return
  pause()
  progress.value = value
  bearing = headingAt(track, value)
  elevation = groundAt(pointAt(track, value))
  moveRider()
  moveCamera()
}

const showOverview = (duration = 1200) => {
  if (!map || !track) return
  pause()
  const lngs = track.points.map((p) => p[0])
  const lats = track.points.map((p) => p[1])
  // Le panneau de commandes, plus haut sur mobile, ne doit pas cacher la route
  const { clientWidth, clientHeight } = map.getContainer()
  const panel = Math.min(clientWidth < 768 ? 260 : 180, clientHeight * 0.4)
  map.fitBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)]
    ],
    {
      padding: { top: 90, right: 50, bottom: panel, left: 50 },
      pitch: 55,
      bearing: 0,
      maxZoom: 15,
      duration
    }
  )
}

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

const loadElevations = async () => {
  try {
    const elevations = await readElevations(samples, loadDemTile)
    if (isUnmounted) return
    slopeValues = slopes(elevations, step)
    if (!isReliefChosen) relief.value = reliefExaggeration(elevations)
    elevationState.value = 'ready'
  } catch (error) {
    console.error('Altitudes de la balade indisponibles:', error)
    elevationState.value = 'error'
  }
}

const changeRelief = (delta: number) => {
  isReliefChosen = true
  relief.value = Math.min(RELIEF_MAX, Math.max(RELIEF_MIN, relief.value + delta))
}

const initMap = async (element: HTMLElement) => {
  if (!track) return
  try {
    // Chargé à l'ouverture seulement : la bibliothèque est lourde
    const maplibre = await import('maplibre-gl')
    if (isUnmounted) return

    maplibre.setWorkerUrl(new URL(workerUrl, window.location.href).href)
    map = new maplibre.Map({
      container: element,
      style: buildStyle(),
      center: track.points[0],
      zoom: 11,
      maxPitch: 80,
      attributionControl: { compact: true }
    })
    map.addControl(
      new maplibre.NavigationControl({ visualizePitch: true }),
      'top-left'
    )

    const start = track.points[0]!
    const end = track.points.at(-1)!
    const isLoop = distanceBetween(start, end) < 200
    const addLabel = (text: string, point: LngLat) =>
      new maplibre.Marker({
        element: createLabel(text),
        anchor: 'bottom',
        offset: [0, -14]
      })
        .setLngLat(point)
        .addTo(map!)
    addLabel(isLoop ? 'Départ et arrivée' : 'Départ', start)
    if (!isLoop) addLabel('Arrivée', end)
    rider = new maplibre.Marker({
      element: createRider(),
      opacityWhenCovered: '1' // Toujours visible, même derrière une crête
    })
      .setLngLat(start)
      .addTo(map)

    // Dès que l'utilisateur prend la main sur la carte, le survol s'arrête
    map.on('mousedown', pause)
    map.on('touchstart', pause)
    map.on('wheel', pause)

    map.once('load', () => {
      // Les altitudes ont pu arriver pendant le chargement de la carte
      applyRelief()
      applyColoring()
      isReady.value = true
    })
    loadElevations()
    showOverview(0)
  } catch (error) {
    console.error('Erreur carte 3D:', error)
    errorMessage.value =
      "La carte 3D n'a pas pu s'afficher. Votre navigateur ne prend peut-être pas en charge WebGL."
  }
}

const toggleBasemap = () => {
  basemap.value = basemap.value === 'aerial' ? 'streets' : 'aerial'
  for (const id of ['aerial', 'streets'] as const) {
    map?.setLayoutProperty(
      id,
      'visibility',
      id === basemap.value ? 'visible' : 'none'
    )
  }
}

const applyRelief = () =>
  map?.setTerrain({ source: 'terrain', exaggeration: relief.value })
const applyColoring = () =>
  map?.getSource<GeoJSONSource>('route')?.setData(routeData())

watch(relief, () => {
  if (isReady.value) applyRelief()
})
watch(activeColoring, () => {
  if (isReady.value) applyColoring()
})

// Le conteneur est rendu dans la modale, donc après le montage du composant
watch(container, (element) => {
  if (element && !map) initMap(element)
})

onBeforeUnmount(() => {
  isUnmounted = true
  pause()
  map?.remove()
  map = null
})
</script>

<template>
  <!-- Échap est géré ici : l'événement ne doit pas aussi quitter le plein écran
       de la carte 2D derrière. -->
  <UModal
    :open="true"
    fullscreen
    :transition="false"
    :title="`${props.ride.title} en 3D`"
    description="Carte en relief de la balade, avec survol animé du tracé."
    :ui="{ overlay: 'z-100000', content: 'z-100000' }"
    @update:open="emit('close')"
  >
    <template #content>
      <div
        class="relative size-full overflow-hidden bg-(--background)"
        @keydown.esc.stop="emit('close')"
      >
        <div ref="container" class="size-full"></div>

        <div
          v-if="errorMessage || !isReady"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-(--background) p-6 text-center text-(--text-color)"
        >
          <template v-if="errorMessage">
            <UIcon name="i-lucide-mountain-snow" class="size-10" />
            <p class="max-w-md text-sm!">{{ errorMessage }}</p>
          </template>
          <template v-else>
            <UIcon
              name="i-lucide-loader-2"
              class="size-10 animate-spin text-(--ui-primary)"
            />
            <p class="text-sm!">Chargement du relief...</p>
          </template>
        </div>

        <div
          class="pointer-events-none absolute top-3 right-16 left-14 flex justify-center"
        >
          <div
            class="max-w-full rounded-xl bg-black/70 px-4 py-2 text-center text-white backdrop-blur-sm"
          >
            <p class="truncate text-base! font-semibold! max-lg:text-sm!">
              {{ props.ride.title }}
            </p>
            <p class="text-xs! opacity-80">
              {{ props.ride.start_town }} → {{ props.ride.end_town }}
            </p>
          </div>
        </div>

        <UButton
          icon="i-lucide-x"
          aria-label="Fermer la vue 3D"
          color="neutral"
          variant="solid"
          size="lg"
          class="absolute top-3 right-3 cursor-pointer"
          @click="emit('close')"
        />

        <div
          v-if="track && isReady && !errorMessage"
          class="absolute inset-x-3 bottom-10 mx-auto flex max-w-4xl flex-col gap-3 rounded-xl bg-black/70 p-3 text-white backdrop-blur-sm"
        >
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <div
              role="group"
              aria-label="Couleur du tracé"
              class="flex rounded-lg bg-white/15 p-0.5"
            >
              <button
                v-for="option in colorings"
                :key="option.value"
                type="button"
                :disabled="option.disabled"
                :aria-pressed="activeColoring === option.value"
                class="cursor-pointer rounded-md px-3 py-1.5 font-medium disabled:cursor-not-allowed disabled:opacity-50"
                :class="{ 'bg-white text-black': activeColoring === option.value }"
                @click="coloring = option.value"
              >
                {{ option.label }}
              </button>
            </div>
            <div
              role="group"
              aria-label="Amplification du relief"
              class="flex items-center gap-1 md:order-last md:ml-auto"
            >
              <UButton
                icon="i-lucide-minus"
                aria-label="Réduire le relief"
                color="neutral"
                variant="solid"
                size="xs"
                class="cursor-pointer"
                :disabled="relief <= RELIEF_MIN"
                @click="changeRelief(-0.5)"
              />
              <span class="min-w-18 text-center tabular-nums">
                Relief × {{ relief.toLocaleString('fr-FR') }}
              </span>
              <UButton
                icon="i-lucide-plus"
                aria-label="Accentuer le relief"
                color="neutral"
                variant="solid"
                size="xs"
                class="cursor-pointer"
                :disabled="relief >= RELIEF_MAX"
                @click="changeRelief(0.5)"
              />
            </div>
            <ul v-if="legend.length" class="flex flex-wrap gap-x-3 gap-y-1">
              <li
                v-for="item in legend"
                :key="item.label"
                class="flex items-center gap-1.5"
              >
                <span
                  class="h-1.5 w-4 rounded-full"
                  :style="{ backgroundColor: item.color }"
                ></span>
                {{ item.label }}
              </li>
            </ul>
            <span v-else-if="elevationState === 'error'" class="opacity-80">
              Pente indisponible : les altitudes n'ont pas pu être chargées.
            </span>
          </div>
          <div class="flex items-center gap-3 max-md:flex-wrap">
          <UButton
            :icon="isPlaying ? 'i-lucide-pause' : 'i-lucide-play'"
            :label="isPlaying ? 'Pause' : 'Survoler'"
            size="lg"
            class="cursor-pointer text-white!"
            @click="isPlaying ? pause() : play()"
          />
          <USlider
            :model-value="progress"
            :min="0"
            :max="track.length"
            :step="10"
            aria-label="Position sur la balade"
            class="min-w-0 flex-1"
            @update:model-value="seek"
          />
          <span class="text-xs whitespace-nowrap tabular-nums">
            {{ km(progress) }} / {{ km(track.length) }} km
          </span>
          <div class="flex gap-2 max-md:w-full">
            <UButton
              icon="i-lucide-scan"
              label="Vue d'ensemble"
              color="neutral"
              variant="solid"
              size="sm"
              class="cursor-pointer max-md:flex-1 max-md:justify-center"
              @click="showOverview()"
            />
            <UButton
              :icon="basemap === 'aerial' ? 'i-lucide-map' : 'i-lucide-satellite'"
              :label="basemap === 'aerial' ? 'Plan' : 'Satellite'"
              color="neutral"
              variant="solid"
              size="sm"
              class="cursor-pointer max-md:flex-1 max-md:justify-center"
              @click="toggleBasemap"
            />
          </div>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>
