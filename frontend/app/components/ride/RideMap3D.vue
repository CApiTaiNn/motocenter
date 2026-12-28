<script setup lang="ts">
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
  Marker
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { ComponentPublicInstance, WatchOptions, WatchSource } from 'vue'
import type { IGeoJSON, IRide, MapItem } from '~/types/ride'
import { IGN_PHOTOS, loadAerialPhoto } from '~/utils/aerialPhotos'
import { RIDE_FALLBACK_COLOR } from '~/utils/ride'
import {
  buildRouteTrack,
  distanceBetween,
  pointAt,
  type LngLat
} from '~/utils/rideFlyover'
import { TERRAIN, buildRideMapStyle, layerVisibility } from '~/utils/rideMapStyle'
import { boundsOf, createRidePins } from '~/utils/ridePins'
import { useRideFlyover } from '~/composables/useRideFlyover'
import { useRouteColoring } from '~/composables/useRouteColoring'

interface IProps {
  rides: IRide[]
  selected: IRide | null
  colorMap: Record<string, string>
  baseLayers: MapItem[]
  baseLayer: string
  isFlat: boolean
}

const props = defineProps<IProps>()
const emit = defineEmits<{
  ready: []
  fail: []
  select: [rideId: string]
  close: []
  visible: [rideIds: string[]]
}>()

const BRITTANY: LngLat = [-3, 48.26]
const START_ZOOM = 8
const PITCH = 55

const LOCALE = {
  'AttributionControl.ToggleAttribution': 'Afficher les sources de la carte',
  'Map.Title': 'Carte des balades',
  'NavigationControl.ResetBearing': 'Glisser pour tourner la carte, cliquer pour remettre le nord en haut',
  'NavigationControl.ZoomIn': 'Zoomer',
  'NavigationControl.ZoomOut': 'Dézoomer',
  'Popup.Close': 'Fermer'
}

const container = ref<HTMLElement | null>(null)
const panel = ref<ComponentPublicInstance | null>(null)

const colorOf = (ride: IRide) => props.colorMap[ride._id] ?? RIDE_FALLBACK_COLOR
// toRaw : MapLibre ne sait pas copier les objets réactifs de Vue
const trackOf = (ride: IRide) => buildRouteTrack(toRaw(ride).geom)

const track = computed(() => (props.selected ? trackOf(props.selected) : null))
const selectedColor = computed(() =>
  props.selected ? colorOf(props.selected) : RIDE_FALLBACK_COLOR
)
const starts = computed(
  () =>
    new Map(
      props.rides.flatMap((ride) => {
        const start = trackOf(ride)?.points[0]
        return start ? [[ride._id, start] as const] : []
      })
    )
)

// Instances MapLibre : hors réactivité, Vue ne doit pas les observer
let map: MapLibreMap | null = null
let maplibre: typeof import('maplibre-gl') | null = null
let pins: ReturnType<typeof createRidePins> | null = null
let rider: Marker | null = null
let flags: Marker[] = []
let isReady = false // Style chargé : la carte accepte des données
let isUnmounted = false

const { isPlaying, progress, play, pause, seek } = useRideFlyover(
  () => map,
  track,
  () => props.isFlat
)
const { coloring, slopeState, legend, sections } = useRouteColoring(track, selectedColor)

const setLines = (source: string, lines: { color: string; points: number[][]; id?: string }[]) =>
  map?.getSource<GeoJSONSource>(source)?.setData({
    type: 'FeatureCollection',
    features: lines.map(({ points, ...properties }) => ({
      type: 'Feature',
      properties,
      geometry: { type: 'LineString', coordinates: points }
    }))
  })

const drawRoute = () => setLines('route', sections.value)

const drawRides = () => {
  setLines(
    'rides',
    props.rides.flatMap((ride) =>
      ((toRaw(ride).geom as IGeoJSON | null)?.features ?? [])
        .filter((feature) => feature.geometry?.type === 'LineString')
        .map((feature) => ({
          id: ride._id,
          color: colorOf(ride),
          points: feature.geometry.coordinates
        }))
    )
  )
  drawPins()
  reportVisibleRides()
}

// Le départ de la balade choisie porte déjà son étiquette
const drawPins = () =>
  pins?.show(
    props.rides.flatMap((ride) => {
      const point = starts.value.get(ride._id)
      if (!point || ride._id === props.selected?._id) return []
      return [{ id: ride._id, title: ride.title, color: colorOf(ride), point }]
    })
  )

/** Signale les balades dont le départ est à l'écran, pour la liste. */
const reportVisibleRides = () => {
  if (!map || isPlaying.value) return
  const bounds = map.getBounds()
  emit(
    'visible',
    [...starts.value].filter(([, start]) => bounds.contains(start)).map(([id]) => id)
  )
}

const createFlag = (text: string, point: LngLat) => {
  const element = document.createElement('div')
  element.className = 'rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white'
  element.textContent = text
  return new maplibre!.Marker({ element, anchor: 'bottom', offset: [0, -14] })
    .setLngLat(point)
    .addTo(map!)
}

const createRider = (point: LngLat) => {
  const element = document.createElement('div')
  element.className = 'size-5 rounded-full border-3 border-white shadow-lg'
  element.style.backgroundColor = selectedColor.value
  // Toujours visible, même derrière une crête
  return new maplibre!.Marker({ element, opacityWhenCovered: '1' })
    .setLngLat(point)
    .addTo(map!)
}

const showOverview = () => {
  if (!map || !track.value) return
  pause()
  // Ni les filtres ni le panneau de la balade ne doivent cacher la route
  const isMobile = map.getContainer().clientWidth < 768
  const panelHeight = panel.value?.$el.offsetHeight ?? 0
  map.fitBounds(boundsOf(track.value.points), {
    padding: { top: isMobile ? 60 : 120, right: 50, bottom: panelHeight + 60, left: 50 },
    pitch: props.isFlat ? 0 : PITCH,
    bearing: 0,
    maxZoom: 14,
    duration: 1500
  })
}

const showSelected = () => {
  if (!map) return
  for (const marker of flags) marker.remove()
  flags = []
  rider?.remove()
  rider = null
  drawPins()

  const opacity: ExpressionSpecification | number = props.selected
    ? ['case', ['==', ['get', 'id'], props.selected._id], 1, 0.4]
    : 1
  map.setPaintProperty('rides', 'line-opacity', opacity)
  map.setPaintProperty('rides-outline', 'line-opacity', opacity)

  if (!track.value) return
  // Les crédits de la carte se replient, le panneau de la balade prend leur place
  map
    .getContainer()
    .querySelector('.maplibregl-ctrl-attrib')
    ?.classList.remove('maplibregl-compact-show')

  const start = track.value.points[0]!
  const end = track.value.points.at(-1)!
  const isLoop = distanceBetween(start, end) < 200
  flags = [createFlag(isLoop ? 'Départ et arrivée' : 'Départ', start)]
  if (!isLoop) flags.push(createFlag('Arrivée', end))
  rider = createRider(start)
  showOverview()
}

const applyBaseLayer = () => {
  for (const { id, isVisible } of layerVisibility(props.baseLayers, props.baseLayer))
    map?.setLayoutProperty(id, 'visibility', isVisible ? 'visible' : 'none')
}

const applyRelief = () => {
  pause()
  map?.setTerrain(props.isFlat ? null : TERRAIN)
  map?.easeTo({ pitch: props.isFlat ? 0 : PITCH, bearing: 0 })
}

const listenToMap = (view: MapLibreMap) => {
  // Dès que l'utilisateur prend la main sur la carte, le survol s'arrête
  let hasStoppedFlight = false
  const takeOver = () => {
    hasStoppedFlight = isPlaying.value
    pause()
  }
  view.on('mousedown', takeOver)
  view.on('touchstart', takeOver)
  view.on('wheel', pause)

  view.on('click', ({ point: { x, y } }) => {
    if (hasStoppedFlight) return
    const [ride] = view.queryRenderedFeatures(
      [
        [x - 6, y - 6],
        [x + 6, y + 6]
      ],
      { layers: ['rides'] }
    )
    if (ride) emit('select', ride.properties.id)
  })
  view.on('mouseenter', 'rides-outline', () => (view.getCanvas().style.cursor = 'pointer'))
  view.on('mouseleave', 'rides-outline', () => (view.getCanvas().style.cursor = ''))
  view.on('moveend', reportVisibleRides)
}

onMounted(async () => {
  try {
    maplibre = await import('maplibre-gl')
    if (isUnmounted) return

    maplibre.setWorkerUrl(new URL(workerUrl, window.location.href).href)
    maplibre.addProtocol(IGN_PHOTOS, loadAerialPhoto)
    map = new maplibre.Map({
      container: container.value!,
      style: buildRideMapStyle(props.baseLayers, props.baseLayer, props.isFlat),
      center: BRITTANY,
      zoom: START_ZOOM,
      pitch: props.isFlat ? 0 : PITCH,
      maxPitch: 80,
      attributionControl: { compact: true },
      locale: LOCALE
    })
    map.addControl(new maplibre.ScaleControl(), 'bottom-left')
    map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), 'bottom-left')
    pins = createRidePins(maplibre, map, (id) => emit('select', id))
    listenToMap(map)

    map.once('style.load', () => {
      isReady = true
      drawRides()
      drawRoute()
      showSelected()
      emit('ready')
    })
  } catch (error) {
    console.error('Erreur carte 3D:', error)
    emit('fail')
  }
})

/** Redessine quand une donnée change, dès que la carte est prête. */
const redrawOn = (source: WatchSource | WatchSource[], draw: () => void, options?: WatchOptions) =>
  watch(source, () => isReady && draw(), options)

redrawOn([() => props.rides, () => props.colorMap], drawRides)
redrawOn(sections, drawRoute)
redrawOn(track, showSelected, { flush: 'post' }) // Le panneau doit être affiché
redrawOn(() => props.baseLayer, applyBaseLayer)
redrawOn(() => props.isFlat, applyRelief)

watch(
  progress,
  (distance) => {
    if (track.value) rider?.setLngLat(pointAt(track.value, distance))
  },
  { flush: 'sync' }
)
watch(isPlaying, (playing) => {
  if (!playing) reportVisibleRides()
})

onBeforeUnmount(() => {
  isUnmounted = true
  pause()
  map?.remove()
  map = null
})

defineExpose({ fly: play })
</script>

<template>
  <!-- Classes à poser ici : MapLibre gère celles de son conteneur -->
  <div
    class="absolute inset-0 z-1 max-md:[&_.maplibregl-ctrl-bottom-left]:bottom-14!"
    :class="[
      // Couleur de la mer, là où une photo manque ou n'est pas encore chargée
      { 'bg-sky-950': props.baseLayer === 'satellite' },
      props.selected && [
        'max-lg:[&_.maplibregl-ctrl-bottom-left]:hidden',
        // Sur téléphone, le panneau de la balade prend la place des crédits
        'max-md:[&_.maplibregl-ctrl-bottom-right]:top-2.5! max-md:[&_.maplibregl-ctrl-bottom-right]:bottom-auto!'
      ]
    ]"
    :data-flying="isPlaying || undefined"
  >
    <div ref="container" class="size-full"></div>
    <RideFlightPanel
      v-if="props.selected && track"
      ref="panel"
      v-model:coloring="coloring"
      :ride="props.selected"
      :length="track.length"
      :progress="progress"
      :is-playing="isPlaying"
      :slope-state="slopeState"
      :legend="legend"
      @play="play"
      @pause="pause"
      @seek="seek"
      @overview="showOverview"
      @close="emit('close')"
    >
      <template #actions><slot name="actions"></slot></template>
    </RideFlightPanel>
  </div>
</template>
