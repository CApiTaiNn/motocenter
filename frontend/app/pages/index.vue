<script setup lang="ts">
import type { IMotorcycle } from '~/types/motorcycles'

const toast = useToast()
const { apiBase } = useRuntimeConfig().public

// Loaded during SSR so search engines see the motorcycles and their links.
// Most compared first: the duel and the line-up show these bikes.
const { data: motorcycles, error: motorcyclesError } = await useAsyncData(
  'home-motorcycles',
  async () => {
    const data = await $fetch<{ motorcycles: IMotorcycle[] }>(
      `${apiBase}motorcycles`,
      {
        params: {
          project:
            'name,year,horsePower,torque,weight,price,imageUrl,brand,numberOfComparison',
          sort: JSON.stringify({ numberOfComparison: -1 })
        }
      }
    )
    return data.motorcycles
  },
  { default: () => [] }
)

const LINEUP_SIZE = 8
const lineup = computed(() => motorcycles.value.slice(0, LINEUP_SIZE))

// A failed call hides its block and keeps the rest of the page.
const { data: facts } = await useAsyncData(
  'home-facts',
  async () => {
    const [motorcycleCount, users, brands] = await Promise.all([
      $fetch<number>(`${apiBase}motorcycles/count`).catch(() => null),
      $fetch<number>(`${apiBase}users/count`).catch(() => null),
      $fetch<{ brands: { name: string }[] }>(`${apiBase}brands`, {
        params: { project: 'name', sort: JSON.stringify({ name: 1 }), limit: 100 }
      })
        .then((res) => res.brands.map((b) => b.name))
        .catch(() => [] as string[])
    ])
    return { motorcycleCount, users, brands }
  },
  { default: () => ({ motorcycleCount: null, users: null, brands: [] as string[] }) }
)

onMounted(() => {
  if (!motorcyclesError.value) return
  toast.add({
    title: 'Chargement impossible',
    description: 'Impossible de charger les données. Réessayez plus tard.',
    color: 'error'
  })
})
</script>

<template>
  <div>
    <AmbientGlow />
    <main class="relative z-10 flex flex-col overflow-x-clip">
      <HeroRide :motorcycles="facts.motorcycleCount" :brands="facts.brands.length || null" />

      <DuelScene :bikes="motorcycles" class="band" />

      <LineupStrip v-if="lineup.length" :bikes="lineup" />

      <section class="band px-[10%] py-22 max-lg:px-[8%] max-lg:py-12 max-md:px-[5%]">
        <RideSection v-reveal :reverse="true" />
      </section>

      <section class="px-[10%] py-22 max-lg:px-[8%] max-lg:py-12 max-md:px-[5%]">
        <ForumSection v-reveal />
      </section>

      <BrandMarquee :names="facts.brands" class="band" />

      <section class="flex flex-col items-center gap-6 px-[10%] py-22 text-center max-lg:px-[8%] max-lg:py-12 max-md:px-[5%]">
        <h2 v-reveal>Quelles motos voulez-vous comparer ?</h2>
        <UButton v-reveal="120" size="xl" color="primary" class="px-8 text-white" to="/comparo">
          Comparer deux motos
        </UButton>
        <p v-if="facts.users" class="text-sm text-(--label-text)">
          {{ facts.users.toLocaleString('fr-FR') }}
          {{ facts.users > 1 ? 'membres inscrits' : 'membre inscrit' }}
        </p>
      </section>
    </main>
  </div>
</template>

<style scoped>
.band {
  background-color: var(--background-secondary);
}
</style>
