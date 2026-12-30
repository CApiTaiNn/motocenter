<script setup lang="ts">
import PanelRides from './PanelRides.vue'
import FormFilters from './FormFilters.vue'
import MapToolbar from './MapToolbar.vue'
import MapViewButtons from './MapViewButtons.vue'
import { useAuth } from '~/composables/useAuth.js'
import { useConnexionModal } from '~/composables/useConnexionModal.js'
import { useRideBrowser } from '~/composables/useRideBrowser'
import { mapBaseLayers } from '~/utils/mapTiles'
import { useFullScreenMap } from '~/utils/ride'

const STORAGE_KEY_FLAT = 'rides-map-2d'

const route = useRoute()
const { user } = useAuth()
const { open: openConnexionModal } = useConnexionModal()
const { isFullScreen, toggleFullScreen } = useFullScreenMap()

const {
  rides,
  isLoading,
  activeFilters,
  search,
  quickFilters,
  filteredRides,
  colorMap,
  filterChoices
} = useRideBrowser()
const showFilters = ref(false)

const baseLayers = mapBaseLayers(useRuntimeConfig().public.maptilerKey)
const baseLayer = ref(baseLayers[0]!.id)
const isFlat = ref(false) // Carte à plat (2D), plus légère pour les petits appareils
const mapState = ref<'loading' | 'ready' | 'failed'>('loading')
const mapView = useTemplateRef<{ fly: () => void }>('mapView')

const selectedId = ref<string | null>(null)
const selected = computed(
  () => rides.value.find((ride) => ride._id === selectedId.value) ?? null
)

// Balades dont le départ est à l'écran. Sans carte, la liste les montre toutes.
const visibleIds = ref<string[]>([])
const listedRides = computed(() =>
  mapState.value === 'failed'
    ? filteredRides.value
    : filteredRides.value.filter((ride) => visibleIds.value.includes(ride._id))
)

/** Montre la balade puis la survole, sans clic de plus. */
const flyOver = async (rideId: string) => {
  selectedId.value = rideId
  await nextTick()
  mapView.value?.fly()
}

const toggleFilters = () => {
  showFilters.value = !showFilters.value
  search.value = ''
}

// Redirige vers le formulaire d'ajout de balade (ouvre la connexion si non connecté)
const goToAddRide = async () => {
  if (!user.value?._id) {
    openConnexionModal()
    return
  }
  await navigateTo({ path: '/ride/addRide', query: { scroll: 'true' } })
}

// Échap ferme d'abord la balade ; une deuxième fois, il quitte le plein écran
const onEscape = (event: KeyboardEvent) => {
  if (!selectedId.value) return
  event.stopPropagation()
  selectedId.value = null
}

// Lien vers une balade depuis une autre page : /ride?ride=<id>, et &fly=true pour
// la survoler. Lu tout de suite : l'adresse est nettoyée après le défilement.
const { ride: linkedRide, fly: isFlyLink, scroll: isScrollLink } = route.query
watch(
  () => mapState.value === 'ready' && !isLoading.value,
  () => {
    if (typeof linkedRide !== 'string') return
    if (isFlyLink === 'true') flyOver(linkedRide)
    else selectedId.value = linkedRide
  },
  { once: true }
)

onMounted(() => {
  isFlat.value = localStorage.getItem(STORAGE_KEY_FLAT) === 'true'
  watch(isFlat, (value) => localStorage.setItem(STORAGE_KEY_FLAT, String(value)))

  if (isScrollLink === 'true') {
    setTimeout(() => {
      scrollToMap('map')
      // Sans passer par le routeur, qui ferait remonter la page en haut
      history.replaceState(history.state, '', route.path)
    }, 400)
  }
})
</script>

<template>
  <div
    id="map"
    class="map-container isolate w-full overflow-hidden bg-gray-50"
    :class="
      isFullScreen
        ? 'is-fullscreen fixed inset-0 z-99999 h-dvh'
        : 'relative mx-auto mb-6 h-[80dvh] max-w-[1680px] rounded-xl'
    "
    tabindex="0"
    @keydown.esc="onEscape"
  >
    <ClientOnly>
      <LazyRideMap3D
        ref="mapView"
        :rides="filteredRides"
        :selected="selected"
        :color-map="colorMap"
        :base-layers="baseLayers"
        :base-layer="baseLayer"
        :is-flat="isFlat"
        @ready="mapState = 'ready'"
        @fail="mapState = 'failed'"
        @select="(rideId: string) => (selectedId = rideId)"
        @close="selectedId = null"
        @visible="(rideIds: string[]) => (visibleIds = rideIds)"
      >
        <template #actions>
          <MapViewButtons
            v-model:is-flat="isFlat"
            :is-full-screen="isFullScreen"
            @toggle-full-screen="toggleFullScreen"
          />
        </template>
      </LazyRideMap3D>
    </ClientOnly>

    <div
      v-if="mapState === 'failed'"
      class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-(--background) p-6 text-center text-(--text-color)"
    >
      <UIcon name="i-lucide-mountain-snow" class="size-10" />
      <p class="max-w-md text-sm!">
        La carte 3D ne peut pas s'afficher sur ce navigateur. Les balades restent
        dans la liste, à droite.
      </p>
    </div>
    <div
      v-else-if="mapState === 'loading' || isLoading"
      class="absolute inset-0 z-2000 flex flex-col items-center justify-center gap-3 bg-(--overlay-loading-background) backdrop-blur-xs"
    >
      <UIcon name="i-lucide-loader-2" class="size-10 animate-spin text-(--ui-primary)" />
      <span class="text-sm font-medium text-(--text-color)">Chargement de la carte...</span>
    </div>

    <MapToolbar
      v-model:base-layer-id="baseLayer"
      v-model:search="search"
      v-model:quick="quickFilters"
      :map-items="baseLayers"
      :class="{ 'max-md:hidden': selected }"
      @toggle-filters="toggleFilters"
    />

    <div
      v-if="!selected"
      class="pointer-events-none absolute right-4 bottom-12 z-1010 flex flex-col items-end gap-2 max-md:bottom-16"
    >
      <MapViewButtons
        v-model:is-flat="isFlat"
        :is-full-screen="isFullScreen"
        @toggle-full-screen="toggleFullScreen"
      />
      <UButton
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
      v-if="showFilters && filterChoices.maxDistance > 1"
      :max-distance-slider="filterChoices.maxDistance"
      :max-duration-slider="filterChoices.maxDuration"
      :list-ride-types="filterChoices.rideTypes"
      :list-start-town="filterChoices.startTowns"
      :list-end-town="filterChoices.endTowns"
      @apply="(filters) => (activeFilters = filters)"
    />

    <PanelRides
      :filtered-rides="listedRides"
      :color-map="colorMap"
      :loading="isLoading || mapState === 'loading'"
      @select="(rideId) => (selectedId = rideId)"
      @flyover="flyOver"
    />
  </div>
</template>
