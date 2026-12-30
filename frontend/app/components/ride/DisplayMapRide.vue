<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { IGeoJSON } from '~/types/ride'
import { baseTiles } from '~/utils/mapTiles'
import { useRideDrawEditor } from '~/composables/useRideDrawEditor'

// Carte 2D du formulaire d'ajout : elle montre le tracé et permet de le dessiner.
// La carte de la page Balades est dans RideMap3D.vue.

interface IProps {
  displayEnlargeButton?: boolean
  displayEditorContainer?: boolean
  disableEditing?: boolean
  disableCreating?: boolean
  disableDeleting?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  displayEnlargeButton: false,
  displayEditorContainer: false,
  disableEditing: false,
  disableCreating: false,
  disableDeleting: false
})

const { maptilerKey } = useRuntimeConfig().public

// INSTANCES LEAFLET
const map = ref<any>(null) // Instance principale de la carte Leaflet
const L_instance = ref<any>(null) // Bibliothèque Leaflet importée dynamiquement côté client uniquement
const drawnItems = ref<any>(null) // Couche stockant les tracés dessinés manuellement par l'utilisateur lors de l'ajout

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

// Met les couches dessinées en GeoJSON et met à jour le v-model geom (null si vide)
const updateGeomModel = (group: any) => {
  const data = group.toGeoJSON()
  geom.value = !data.features || data.features.length === 0 ? null : data
}

// PENDANT CREATION DU COMPOSANT
onMounted(async () => {
  isMapLoading.value = true

  // Leaflet et ses plugins sont importés dynamiquement pour éviter les erreurs SSR (pas de window côté serveur)
  const L = await import('leaflet')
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

  // Leaflet-Draw s'attache à window.L après son import, on récupère cette instance
  const LDraw = (window as any).L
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

  const { url, attribution } = baseTiles(maptilerKey).streets
  L.tileLayer(url, { attribution, maxZoom: 20 }).addTo(map.value)

  isMapLoading.value = false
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
      v-if="isMapLoading"
      class="absolute top-0 left-0 z-2000 flex size-full items-center justify-center bg-(--overlay-loading-background) backdrop-blur-xs"
    >
      <div class="flex flex-col items-center gap-3">
        <UIcon name="i-lucide-loader-2" class="loader-icon size-10 text-(--ui-primary)" />
        <span class="text-sm font-medium text-(--text-color)">Chargement de la carte...</span>
      </div>
    </div>
    <div
      v-if="props.displayEnlargeButton"
      class="pointer-events-none absolute right-4 bottom-6 z-1010 flex flex-col items-end gap-2"
    >
      <UButton
        :icon="isFullScreen ? 'i-lucide-minimize' : 'i-lucide-maximize'"
        class="pointer-events-auto cursor-pointer"
        color="neutral"
        variant="subtle"
        @click="toggleFullScreen"
      />
    </div>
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
