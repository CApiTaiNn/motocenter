import type { IMotorcycle } from '~/types/motorcycles'

export interface IMotorcycleOption {
  label: string
  value: string
}

const PAGE_SIZE = 100 // Plafond de l'API pour les visiteurs

/** Toutes les motos visibles, triées, pour une liste déroulante. */
export function useMotorcycleOptions() {
  const apiBase = useRuntimeConfig().public.apiBase
  const options = ref<IMotorcycleOption[]>([])
  const isLoading = ref(false)

  async function load() {
    isLoading.value = true
    try {
      const all: IMotorcycle[] = []
      let page: IMotorcycle[]
      do {
        const data = await $fetch<{ motorcycles: IMotorcycle[] }>(
          `${apiBase}motorcycles`,
          {
            credentials: 'include',
            params: {
              project: 'name,year,brand',
              sort: JSON.stringify({ _id: 1 }),
              limit: PAGE_SIZE,
              skip: all.length
            }
          }
        )
        page = data.motorcycles
        all.push(...page)
      } while (page.length === PAGE_SIZE)

      options.value = all
        .map((m) => ({
          label: `${m.brand?.name ?? ''} ${m.name} (${m.year})`.trim(),
          value: m._id
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
    } finally {
      isLoading.value = false
    }
  }

  return { options, isLoading, load }
}
