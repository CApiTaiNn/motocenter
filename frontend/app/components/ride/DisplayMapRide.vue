<script setup lang="ts">
import { onMounted, ref, watch, computed, type Ref } from 'vue'
import type { IFilterObject, IGeoJSON, IRide, RideResponse } from '~/types/ride'
import PanelRides from './PanelRides.vue'
import FormFilters from './FormFilters.vue'
import MapToolbar from './MapToolbar.vue'
import {
  getWeightByZoom,
  getMapPinSvg,
  buildRidePopup,
  buildRideColorMap,
  RIDE_FALLBACK_COLOR
} from '~/utils/ride'
import {
  DEFAULT_QUICK_FILTERS,
  DEFAULT_RIDE_FILTERS,
  filterRides,
  parseRideFilters,
  serializeRideFilters
} from '~/utils/rideFilters'
import { mapBaseLayers } from '~/utils/mapTiles'
import { useRideDrawEditor } from '~/composables/useRideDrawEditor'
import { useAuth } from '~/composables/useAuth.js'
import { useConnexionModal } from '~/composables/useConnexionModal.js'

interface IProps {
  displayFilters?: boolean
  displayEnlargeButton?: boolean
  displayAddRideButton?: boolean
  displayRideList?: boolean
  displayMapLoader?: boolean
  displayRide?: boolean
  displayEditorContainer?: boolean
  disableEditing?: boolean
  disableCreating?: boolean
  disableDeleting?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  displayFilters: false,
  displayEnlargeButton: false,
  displayAddRideButton: false,
  displayRideList: false,
  displayMapLoader: true,
  displayRide: false,
  displayEditorContainer: false,
  disableEditing: false,
  disableCreating: false,
  disableDeleting: false
})

// INSTANCES LEAFLET
const map = ref<any>(null) // Instance principale de la carte Leaflet
const currentTileLayer = ref<any>(null) // Couche de tuiles active (fond de plan OSM, satellite, etc.)
const ridesLayerGroup = ref<any>(null) // Groupe de couches contenant les tracés et marqueurs des balades
const L_instance = ref<any>(null) // Bibliothèque Leaflet importée dynamiquement côté client uniquement
const LDraw_instance = ref<any>(null) // Leaflet avec les outils de dessin (Leaflet-Draw)
const drawnItems = ref<any>(null) // Couche stockant les tracés dessinés manuellement par l'utilisateur lors de l'ajout

const route = useRoute() // Récupérer les paramètres get passé (notamment pour le scroll automatique)
const router = useRouter() // Changer l'URL pour enlever le paramètre GET quand le scroll est fini

const { user } = useAuth()
const { open: openConnexionModal } = useConnexionModal()

// Redirige vers le formulaire d'ajout de balade (ouvre la connexion si non connecté)
const goToAddRide = async () => {
  if (!user.value?._id) {
    openConnexionModal()
    return
  }

  await navigateTo({
    path: '/ride/addRide',
    query: { scroll: 'true' }
  })
}

// GeoJSON du tracé dessiné, partagé avec le composant parent
const geom = defineModel('geom', {
  type: Object as () => IGeoJSON | null,
  default: null
})

// État de la carte en chargement, partagé avec le parent pour qu'il puisse mettre la carte en chargement
const isMapLoading = defineModel('isMapLoading', {
  type: Boolean,
  default: false
})

// État courant de la carte
const { isFullScreen, toggleFullScreen } = useFullScreenMap(map)
const drawInstruction = ref<string | null>(null) // Message affiché en bas de la carte pendant des actions de dessin/modification/suppression
const selectedId = ref<string>('default') // Identifiant du fond de plan sélectionné

const ride3d = ref<IRide | null>(null) // Balade ouverte dans la vue 3D

let activeTraceLayer: any = null

// Marker + cluster refs kept so an external caller (e.g. the homepage teaser
// linking to /ride?ride=<id>) can focus a specific ride after load.
let markersById: Record<string, any> = {}
let markersClusterRef: any = null

// Liste des fonds de carte disponibles avec leur URL
const mapItems = mapBaseLayers(useRuntimeConfig().public.maptilerKey)

// GESTION DES FILTRES ET LEUR ÉTAT
const STORAGE_KEY_FILTER = 'rides-filters'
provide('STORAGE_KEY_FILTER', STORAGE_KEY_FILTER)

// État de tous les filtres courants. Typé à la main : ref() perd les champs privés de CalendarDate.
const activeFilters = ref(structuredClone(DEFAULT_RIDE_FILTERS)) as Ref<IFilterObject>
const showFilters = ref<boolean>(false) // État d'affichage du panel de filtre
const searchValue = ref<string>('') // Input de recherche global en haut de la carte
const quickFilters = ref({ ...DEFAULT_QUICK_FILTERS }) // Boutons rapides en haut de la carte

const distanceMax = ref<number>(1) // Borner le slider de distance à la balade la plus longue+1
const durationMax = ref<number>(1) // Borner le slider de duration à la balade la plus longue+1
const listRideTypes = ref<string[]>([]) // Liste de tous les types de balades qui existe (des balades en BDD)
const listStartTown = ref<string[]>([]) // Liste de toutes les villes de départ de balades qui existe (des balades en BDD)
const listEndTown = ref<string[]>([]) // Liste de toutes les villes d'arrivée de balades qui existe (des balades en BDD)

// ÉTAT DES BALADES AFFICHÉS
const isRidesLoading = ref<boolean>(false) // Chargement de la liste des balades
const toast = useToast()
const dataRides = ref<IRide[]>([]) // Toutes les balades récupérées depuis le back
const visibleRides = ref<IRide[]>([]) // Balades dont le point de départ est visible dans la vue courante de la carte

// Calcule les balades correspondant à tous les filtres actifs (recherche, sliders, boutons rapides)
const filteredRides = computed<IRide[]>(() =>
  filterRides(dataRides.value, activeFilters.value, searchValue.value, quickFilters.value)
)

// Couleur de chaque balade affichée, attribuée par rang de longueur sur
// l'ensemble filtré (vert → rouge). Recalculée quand les balades affichées
// changent ; partagée par les pins, les tracés et la liste.
const rideColorMap = computed<Record<string, string>>(() =>
  buildRideColorMap(filteredRides.value)
)

// FONCTIONS SUR LA CARTE
/**
 * Met à jour le fond de carte (tiles) de l'instance Leaflet
 * @param id - L'identifiant du style de carte sélectionné (ex: 'osm', 'satellite')
 * @param L  - L'instance de la bibliothèque Leaflet
 */
const updateMapBackground = (id: string, L: any) => {
  // Rechercher la config du fond ce carte demandé
  const style = mapItems.find((m) => m.id === id)

  // Au cas où, si la carte et le fond de carte n'est pas trouvé, on arrête
  if (!map.value || !style) return

  // Si il y a déjà un fond de carte on le retire d'abord
  if (currentTileLayer.value) {
    map.value.removeLayer(currentTileLayer.value)
  }

  // Créer et ajouter le fond de plan
  currentTileLayer.value = L.tileLayer(style.url, {
    attribution: style.attribution, // Crédits obligatoires (ex: © OpenStreetMap)
    maxZoom: 20
  }).addTo(map.value)
}

/**
 * Filtre les balades pour ne garder que celles dont le départ est visible à l'écran.
 */
const updateVisibleRides = () => {
  // Si pas de carte ou qu'il n'y a pas de ride trouvé pendant les filtres, alors on vide
  if (!map.value || !filteredRides.value.length) {
    visibleRides.value = []
    return
  }

  // On récupère les limites de la carte
  const bounds = map.value.getBounds()

  // On filtre la liste déjà filtrée pour y ajouter la contrainte des bounds
  visibleRides.value = filteredRides.value.filter((ride) => {
    const startPoint = ride.geom.features[0].geometry.coordinates[0]

    return bounds.contains(
      L_instance.value.latLng(startPoint[1], startPoint[0])
    )
  })
}

/**
 * Gère l'affichage complet des balades sur la carte.
 * Cette fonction nettoie les anciens tracés et reconstruit les clusters et les markers
 * en fonction des filtres appliqués (Type, Distance, etc.).
 */
const renderRides = (isZooming = false) => {
  const L = L_instance.value
  const LDraw = LDraw_instance.value
  if (!map.value || !L || !LDraw) return

  // Nettoyage du tracé actif avant de reconstruire les couches
  if (activeTraceLayer && !isZooming) {
    map.value.removeLayer(activeTraceLayer)
    activeTraceLayer = null
  }
  // On retire le groupe de couches précédent de la carte pour repartir de zéro
  if (ridesLayerGroup.value) map.value.removeLayer(ridesLayerGroup.value)

  // Initialisation d'un nouveau groupe de couches
  ridesLayerGroup.value = L.layerGroup()

  // Si aucune balade ne correspond aux filtres, on s'arrête
  if (filteredRides.value.length === 0) return

  const bounds = L.latLngBounds([]) // Calcul la vue qu'il faut pour affiché toutes les balades
  const currentZoom = map.value.getZoom()

  // Création des couches de cluster
  const markersCluster = LDraw.markerClusterGroup({
    animateAddingMarkers: false,
    zoomToBoundsOnClick: true
  })
  markersClusterRef = markersCluster
  markersById = {}

  filteredRides.value.forEach((ride: IRide) => {
    // Couleur attribuée par rang de longueur (vert → rouge)
    const rideColor = rideColorMap.value[ride._id] || RIDE_FALLBACK_COLOR

    const dynamicIcon = L.divIcon({
      html: getMapPinSvg(rideColor),
      iconSize: [26, 26],
      iconAnchor: [13, 10],
      className: 'custom-dynamic-pin'
    })

    const start = ride.geom.features[0].geometry.coordinates[0]
    const popup = buildRidePopup(L, ride, () => {
      ride3d.value = ride
    })

    // Création du marker du point de départ
    const marker = L.marker([start[1], start[0]], { icon: dynamicIcon })
      .bindPopup(popup.content, popup.options)
      .on('popupopen', () => {
        if (activeTraceLayer) {
          map.value.removeLayer(activeTraceLayer)
        }

        activeTraceLayer = L.geoJSON(ride.geom as any, {
          style: {
            color: rideColor,
            weight: getWeightByZoom(currentZoom),
            opacity: 1
          }
        }).addTo(map.value)
      })

    markersCluster.addLayer(marker)
    markersById[ride._id] = marker
    bounds.extend([start[1], start[0]])
  })

  // On ajoute la couche de cluster et on l'ajoute à la carte
  ridesLayerGroup.value.addLayer(markersCluster)
  ridesLayerGroup.value.addTo(map.value)
}

/**
 * Centre la carte sur une balade et ouvre sa popup (déclenchant l'affichage du
 * tracé). Utilisé quand on arrive sur /ride?ride=<id> depuis une autre page.
 */
const focusRide = (rideId: string) => {
  const marker = markersById[rideId]
  if (!marker || !markersClusterRef) return

  // zoomToShowLayer dézoome/recentre pour sortir le marker de son cluster, puis
  // on ouvre la popup une fois qu'il est visible.
  markersClusterRef.zoomToShowLayer(marker, () => marker.openPopup())
}

const openRide3d = (rideId: string) => {
  ride3d.value = dataRides.value.find((r) => r._id === rideId) ?? null
}

const onApplyFilters = (payload: IFilterObject) => {
  activeFilters.value = payload
}

// Affichage ou non du panel de filtre
const handleFilters = () => {
  showFilters.value = !showFilters.value
  searchValue.value = ''
}

// Met les couches dessinées en GeoJSON et met à jour le v-model geom (null si vide)
const updateGeomModel = (group: any) => {
  const data = group.toGeoJSON()
  geom.value = !data.features || data.features.length === 0 ? null : data
}

const loadRides = async () => {
  isRidesLoading.value = true
  try {
    const res = await fetch(
      `${useRuntimeConfig().public.apiBase}rides?project=all&deep=true`
    )
    const data: RideResponse = await res.json()

    if (data.rides && data.rides.length > 0) {
      dataRides.value = data.rides
      distanceMax.value = getMax(data.rides, 'distance')
      durationMax.value = getMax(data.rides, 'duration')
      listRideTypes.value = getUniqueValues(data.rides, 'ride_type')
      listStartTown.value = getUniqueValues(data.rides, 'start_town')
      listEndTown.value = getUniqueValues(data.rides, 'end_town')
      renderRides()

      // Focus a specific ride when linked from elsewhere (e.g. homepage
      // teaser → /ride?ride=<id>).
      const rideIdParam = route.query.ride
      if (typeof rideIdParam === 'string') {
        setTimeout(() => focusRide(rideIdParam), 300)
      }
    }
  } catch (e) {
    console.error('Erreur fetch:', e)
    toast.add({
      title: 'Erreur',
      description: "Les balades n'ont pas pu être chargées.",
      color: 'error'
    })
  } finally {
    isMapLoading.value = false
    isRidesLoading.value = false
  }

  // Adapte l'épaisseur des tracés au niveau de zoom et met à jour la liste des balades visibles
  map.value.on('zoomend', () => {
    const newWeight = getWeightByZoom(map.value.getZoom())

    if (ridesLayerGroup.value) {
      ridesLayerGroup.value.eachLayer((layer: any) => {
        if (layer.setStyle) layer.setStyle({ weight: newWeight })
      })
    }

    if (activeTraceLayer) {
      activeTraceLayer.setStyle({ weight: newWeight })
      activeTraceLayer.bringToFront()
    }

    updateVisibleRides()
  })
  map.value.on('moveend', updateVisibleRides)
}

// Restaure les filtres sauvegardés puis les persiste à chaque changement
const persistFilters = () => {
  const saved = localStorage.getItem(STORAGE_KEY_FILTER)
  if (saved) activeFilters.value = parseRideFilters(saved)

  watch(
    activeFilters,
    (newVal) => localStorage.setItem(STORAGE_KEY_FILTER, serializeRideFilters(newVal)),
    { deep: true }
  )
}

// PENDANT CREATION DU COMPOSANT
onMounted(async () => {
  // On scrolle à la map si le paramètre GET est là
  if (route.query.scroll === 'true') {
    setTimeout(() => {
      scrollToMap('map')
      router.replace({ query: {} })
    }, 400)
  }

  isMapLoading.value = true

  // Leaflet et ses plugins sont importés dynamiquement pour éviter les erreurs SSR (pas de window côté serveur)
  const L = await import('leaflet')
  await import('leaflet.markercluster')
  await import('leaflet-draw')
  L_instance.value = L

  // Paramétrage de la map
  map.value = L.map('map', {
    zoomControl: false,
    preferCanvas: false,
    doubleClickZoom: false,
    zoomAnimation: true,
    markerZoomAnimation: true
  }).setView([48.26, -3], 9)
  L.control.zoom({ position: 'bottomleft' }).addTo(map.value)
  L.control.scale({ imperial: false }).addTo(map.value)

  map.value.on('click', () => {
    if (activeTraceLayer) {
      map.value.removeLayer(activeTraceLayer)
      activeTraceLayer = null
    }
  })

  // Leaflet-Draw s'attache à window.L après son import, on récupère cette instance
  const LDraw = (window as any).L
  LDraw_instance.value = LDraw
  convertToFrench(LDraw) // Mettre en français leaflet draw

  // Création de la couche pour dessiner le tracé
  drawnItems.value = new LDraw.FeatureGroup()
  map.value.addLayer(drawnItems.value)

  if (props.displayEditorContainer && LDraw.Control?.Draw) {
    useRideDrawEditor({
      map: map.value,
      LDraw,
      drawnItems: drawnItems.value,
      drawInstruction,
      disableEditing: () => props.disableEditing,
      disableCreating: () => props.disableCreating,
      disableDeleting: () => props.disableDeleting,
      onChange: updateGeomModel
    })
  }

  // Appliqué le fond de carte voulu
  updateMapBackground(selectedId.value, L)

  if (props.displayRide) await loadRides()
  if (props.displayFilters) persistFilters()

  isMapLoading.value = false
})

// Dès que le fond de plan est changé
watch(selectedId, (newId: string) =>
  updateMapBackground(newId, L_instance.value)
)

// Quand les filtres changent
watch(filteredRides, () => {
  renderRides(true)
  updateVisibleRides()

  if (activeTraceLayer && map.value) {
    activeTraceLayer.bringToFront()
  }
})

// Quand le v-model geom change depuis l'extérieur (ex: calcul GPS), on redessine le tracé sur la carte
watch(
  () => geom.value,
  (newGeom) => {
    if (!map.value || !L_instance.value || !newGeom) return

    isMapLoading.value = true
    drawnItems.value.clearLayers()

    // Créer la ligne
    const geojsonLayer = L_instance.value.geoJSON(newGeom)
    geojsonLayer.eachLayer((layer: any) => {
      if (layer instanceof L_instance.value.Polyline)
        drawnItems.value.addLayer(layer)
    })

    // Zoomer sur le tracé
    const bounds = geojsonLayer.getBounds()
    if (bounds.isValid()) map.value.fitBounds(bounds, { padding: [30, 30] })

    isMapLoading.value = false
  },
  { immediate: true } // Permet le lancement dès le début sans changement
)
</script>

<template>
  <div
    class="map-container relative! mx-auto mb-6 h-[80dvh] w-full max-w-[1680px] overflow-hidden rounded-xl bg-gray-50"
    :class="{ 'is-fullscreen': isFullScreen }"
    tabindex="0"
    @keydown.esc="toggleFullScreen"
  >
    <Transition name="slide-fade">
      <div
        v-if="drawInstruction"
        class="absolute bottom-[15px] left-1/2 z-2000 flex w-auto -translate-x-1/2 items-center rounded-full border border-solid border-(--ui-primary) bg-(--background) px-6 py-3 text-sm font-medium text-(--text-color) shadow-(--shadow-xl) backdrop-blur-sm"
      >
        <UIcon name="i-lucide-info" class="mr-2 size-5" />
        {{ drawInstruction }}
      </div>
    </Transition>

    <div id="map"></div>
    <div
      v-if="isMapLoading && props.displayMapLoader"
      class="absolute top-0 left-0 z-2000 flex size-full items-center justify-center bg-(--overlay-loading-background) backdrop-blur-xs"
    >
      <div class="flex flex-col items-center gap-3">
        <UIcon name="i-lucide-loader-2" class="loader-icon size-10 text-(--ui-primary)" />
        <span class="text-sm font-medium text-(--text-color)">Chargement de la carte...</span>
      </div>
    </div>
    <MapToolbar
      v-if="props.displayFilters"
      v-model:base-layer-id="selectedId"
      v-model:search="searchValue"
      v-model:quick="quickFilters"
      :map-items="mapItems"
      @toggle-filters="handleFilters"
    />
    <div
      v-if="props.displayEnlargeButton || props.displayAddRideButton"
      class="pointer-events-none absolute right-4 bottom-6 z-1010 flex flex-col items-end gap-2"
    >
      <UButton
        v-if="props.displayEnlargeButton"
        :icon="isFullScreen ? 'i-lucide-minimize' : 'i-lucide-maximize'"
        class="pointer-events-auto cursor-pointer"
        color="neutral"
        variant="subtle"
        @click="toggleFullScreen"
      />
      <UButton
        v-if="props.displayAddRideButton"
        icon="i-lucide-plus"
        size="lg"
        color="primary"
        variant="solid"
        class="pointer-events-auto cursor-pointer text-white!"
        @click="goToAddRide"
      >
        Ajouter une balade
      </UButton>
    </div>

    <FormFilters
      v-if="showFilters && distanceMax > 1 && props.displayFilters"
      :max-distance-slider="distanceMax"
      :max-duration-slider="durationMax"
      :list-ride-types="listRideTypes"
      :list-start-town="listStartTown"
      :list-end-town="listEndTown"
      @apply="onApplyFilters"
    />

    <PanelRides
      v-if="props.displayRideList"
      :filtered-rides="visibleRides"
      :color-map="rideColorMap"
      :loading="isRidesLoading"
      @select="focusRide"
      @view3d="openRide3d"
    />

    <LazyRide3DViewer
      v-if="ride3d"
      :ride="ride3d"
      :color="rideColorMap[ride3d._id]"
      @close="ride3d = null"
    />
  </div>
</template>

<style scoped>

/* Animation du loader (keyframes non exprimable en utilitaire) */
.loader-icon {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* --- CONTENEUR CARTE --- */
.map-container {
  transition:
    width 0.3s ease-in-out,
    height 0.3s ease-in-out;
}

.map-container.is-fullscreen {
  position: fixed !important;
  top: 0 !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  width: 100vw !important;
  max-width: none !important;
  height: 100dvh !important;
  z-index: 99999 !important;
  margin: 0 !important;
  border-radius: 0 !important;
}

#map {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  touch-action: none;
}

/* Animation d'apparition du bandeau */
.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.3s ease-out;
}
.slide-fade-enter-from,
.slide-fade-leave-to {
  transform: translate(-50%, 20px);
  opacity: 0;
}
</style>

<style scoped src="./DisplayMapRide.leaflet.css"></style>
