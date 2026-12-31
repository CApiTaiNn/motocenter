<script setup lang="ts">
import type { IMotorcycle } from '~/types/motorcycles'
import CarrouselMotorcycles from '~/components/CarrouselMotorcycles.vue'

const emit = defineEmits<{ selected: [id: string, imageUrl: string] }>()

const apiBase = useRuntimeConfig().public.apiBase

// The card shows brand, category/A2, year, weight and comparison count:
// all must be projected or they render blank.
const PROJECT =
  'name,year,horsePower,torque,weight,price,imageUrl,brand,category,isAvailableA2,numberOfComparison'
const LIMIT = 10
// Most catalogue bikes have no photo yet: show the ones that have one first,
// then the most compared.
const SORT = JSON.stringify({ imageUrl: -1, numberOfComparison: -1 })

const groups = reactive([
  { title: 'Pour la performance', filter: { category: 'sportsbike' }, items: [] as IMotorcycle[] },
  { title: 'Pour le A2', filter: { isAvailableA2: true }, items: [] as IMotorcycle[] },
  { title: "Pour l'aventure", filter: { category: 'adventure' }, items: [] as IMotorcycle[] }
])
const loading = ref(true)
const loadError = ref(false)
const isEmpty = computed(
  () => !loading.value && !loadError.value && groups.every((g) => g.items.length === 0)
)

async function fetchGroups() {
  loading.value = true
  loadError.value = false
  try {
    await Promise.all(
      groups.map(async (group) => {
        const data = await $fetch<{ motorcycles: IMotorcycle[] }>(
          `${apiBase}motorcycles`,
          { params: { filter: JSON.stringify(group.filter), project: PROJECT, sort: SORT, limit: LIMIT } }
        )
        group.items = data.motorcycles
      })
    )
  } catch (error) {
    // Without this the empty state would reassure ("catalogue se remplit") on a
    // real load failure.
    console.error('Erreur chargement carrousels:', error)
    loadError.value = true
  } finally {
    loading.value = false
  }
}

onMounted(fetchGroups)
</script>

<template>
  <template v-if="loading">
    <div v-for="n in 3" :key="n" class="px-6 lg:px-12">
      <USkeleton class="mb-4 h-8 w-48 rounded-sm" />
      <div class="flex gap-4 overflow-hidden">
        <USkeleton
          v-for="i in 4"
          :key="i"
          class="h-40 w-64 shrink-0 rounded-xl"
        />
      </div>
    </div>
  </template>
  <div
    v-else-if="loadError"
    class="mx-6 flex items-center gap-4 rounded-xl border border-(--ui-error)/40 bg-(--ui-error)/5 p-5 lg:mx-12"
  >
    <UIcon
      name="i-lucide-triangle-alert"
      class="size-8 shrink-0 text-(--ui-error)"
    />
    <div>
      <p class="font-semibold">Le garage est fermé</p>
      <p class="text-sm text-(--label-text)">
        Les motos n’ont pas pu être chargées. Réessayez plus tard.
      </p>
    </div>
  </div>
  <div
    v-else-if="isEmpty"
    class="mx-6 flex items-center gap-4 rounded-xl border border-(--border-gray) p-5 lg:mx-12"
  >
    <UIcon
      name="i-lucide-bike"
      class="size-8 shrink-0 text-(--ui-primary)"
    />
    <div>
      <p class="font-semibold">Aucune moto à comparer pour le moment</p>
      <p class="text-sm text-(--label-text)">
        Revenez bientôt, le catalogue se remplit.
      </p>
    </div>
  </div>
  <template v-else>
    <div v-for="group in groups" :key="group.title">
      <h3 v-reveal class="mb-4 flex items-center gap-2 px-6 text-left text-lg font-bold lg:px-12">
        <span class="h-5 w-1 rounded-full bg-(--ui-primary)" aria-hidden="true" />
        {{ group.title }}
      </h3>
      <CarrouselMotorcycles
        :items="group.items"
        @selected="(id: string, imageUrl: string) => emit('selected', id, imageUrl)"
      />
    </div>
  </template>
</template>
