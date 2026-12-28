import type { Ref } from 'vue'
import type { IFilterObject, IRide, RideResponse } from '~/types/ride'
import { buildRideColorMap, getMax, getUniqueValues } from '~/utils/ride'
import {
  DEFAULT_QUICK_FILTERS,
  DEFAULT_RIDE_FILTERS,
  filterRides,
  parseRideFilters,
  serializeRideFilters
} from '~/utils/rideFilters'

const STORAGE_KEY_FILTER = 'rides-filters'

/** Balades de la page Balades : chargement, filtres et couleurs. */
export function useRideBrowser() {
  const { apiBase } = useRuntimeConfig().public
  const toast = useToast()
  provide('STORAGE_KEY_FILTER', STORAGE_KEY_FILTER) // Lu par le panneau de filtres

  const rides = ref<IRide[]>([]) // Toutes les balades récupérées depuis le back
  const isLoading = ref(true)

  // Typé à la main : ref() perd les champs privés de CalendarDate.
  const activeFilters = ref(structuredClone(DEFAULT_RIDE_FILTERS)) as Ref<IFilterObject>
  const search = ref('')
  const quickFilters = ref({ ...DEFAULT_QUICK_FILTERS })

  // Balades correspondant à tous les filtres actifs (recherche, panneau, boutons rapides)
  const filteredRides = computed<IRide[]>(() =>
    filterRides(rides.value, activeFilters.value, search.value, quickFilters.value)
  )

  // Couleur de chaque balade affichée, attribuée par rang de longueur sur
  // l'ensemble filtré (vert → rouge). Partagée par les départs, les tracés et la liste.
  const colorMap = computed(() => buildRideColorMap(filteredRides.value))

  // Choix proposés par le panneau de filtres, d'après les balades existantes
  const filterChoices = computed(() => ({
    maxDistance: getMax(rides.value, 'distance'),
    maxDuration: getMax(rides.value, 'duration'),
    rideTypes: getUniqueValues(rides.value, 'ride_type'),
    startTowns: getUniqueValues(rides.value, 'start_town'),
    endTowns: getUniqueValues(rides.value, 'end_town')
  }))

  const loadRides = async () => {
    try {
      const res = await fetch(`${apiBase}rides?project=all&deep=true`)
      const data: RideResponse = await res.json()
      rides.value = data.rides ?? []
    } catch (e) {
      console.error('Erreur fetch:', e)
      toast.add({
        title: 'Erreur',
        description: "Les balades n'ont pas pu être chargées.",
        color: 'error'
      })
    } finally {
      isLoading.value = false
    }
  }

  onMounted(() => {
    // Restaure les filtres sauvegardés puis les persiste à chaque changement
    const saved = localStorage.getItem(STORAGE_KEY_FILTER)
    if (saved) activeFilters.value = parseRideFilters(saved)
    watch(
      activeFilters,
      (filters) => localStorage.setItem(STORAGE_KEY_FILTER, serializeRideFilters(filters)),
      { deep: true }
    )

    loadRides()
  })

  return {
    rides,
    isLoading,
    activeFilters,
    search,
    quickFilters,
    filteredRides,
    colorMap,
    filterChoices
  }
}
