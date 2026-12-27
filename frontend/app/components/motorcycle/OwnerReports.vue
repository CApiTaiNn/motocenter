<script setup lang="ts">
import type { IAverage, IOwnerStats } from '~/types/ownerReport'

const props = defineProps<{ motorcycleId: string }>()

const apiBase = useRuntimeConfig().public.apiBase
const stats = ref<IOwnerStats | null>(null)

const format = (value: number, digits = 0) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: digits })

const figures = computed(() => {
  const list: { label: string; value: string; count: number }[] = []
  const add = (
    label: string,
    unit: string,
    average: IAverage | null | undefined,
    digits = 0
  ) => {
    if (average) {
      list.push({
        label,
        value: `${format(average.average, digits)} ${unit}`,
        count: average.count
      })
    }
  }
  add('Conso réelle', 'L/100 km', stats.value?.consumption, 1)
  add('Entretien par an', '€', stats.value?.maintenanceCost)
  add('Kilométrage moyen', 'km', stats.value?.mileage)
  return list
})

onMounted(async () => {
  try {
    stats.value = await $fetch<IOwnerStats>(
      `${apiBase}owner-reports/motorcycle/${props.motorcycleId}`
    )
  } catch (error) {
    console.error('Retours des propriétaires indisponibles:', error)
  }
})
</script>

<template>
  <section class="flex w-3/5 flex-col gap-6 max-lg:w-[75%]! max-md:w-[90%]!">
    <h2 class="text-center text-3xl max-lg:text-lg">Retours des propriétaires</h2>

    <dl
      v-if="figures.length"
      class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4"
    >
      <div
        v-for="figure in figures"
        :key="figure.label"
        class="flex flex-col items-center gap-1 rounded-lg border border-solid border-(--border-gray) p-4 text-center"
      >
        <dt class="text-sm font-bold text-(--label-text)">{{ figure.label }}</dt>
        <dd class="text-2xl font-bold">{{ figure.value }}</dd>
        <dd class="text-xs text-(--label-text)">
          {{
            figure.count > 1
              ? `Moyenne de ${figure.count} propriétaires`
              : 'Selon 1 propriétaire'
          }}
        </dd>
      </div>
    </dl>

    <ul v-if="stats?.reviews.length" class="flex flex-col gap-4">
      <li
        v-for="review in stats.reviews"
        :key="review._id"
        class="flex flex-col gap-2 rounded-lg border border-solid border-(--border-gray) p-4"
      >
        <p class="text-sm! text-(--label-text)">
          <span class="font-bold">{{ review.user?.pseudo ?? 'Ancien membre' }}</span>
          <template v-if="review.mileage !== undefined">
            · {{ format(review.mileage) }} km
          </template>
        </p>
        <p v-if="review.pros" class="flex gap-2 text-sm!">
          <UIcon
            name="i-lucide-thumbs-up"
            class="mt-0.5 size-4 shrink-0 text-(--ui-success)"
            aria-label="Points forts"
          />
          <span class="min-w-0 wrap-anywhere whitespace-pre-line">{{ review.pros }}</span>
        </p>
        <p v-if="review.cons" class="flex gap-2 text-sm!">
          <UIcon
            name="i-lucide-thumbs-down"
            class="mt-0.5 size-4 shrink-0 text-(--ui-error)"
            aria-label="Points faibles"
          />
          <span class="min-w-0 wrap-anywhere whitespace-pre-line">{{ review.cons }}</span>
        </p>
      </li>
    </ul>

    <div class="flex flex-col items-center gap-3 text-center">
      <p v-if="stats && !stats.count">
        Aucun propriétaire n'a encore partagé ses chiffres.
      </p>
      <UButton
        :to="{ path: '/contribuer', query: { moto: motorcycleId } }"
        label="J'ai cette moto : partager mes données"
        icon="i-lucide-clipboard-pen"
        size="lg"
        class="rounded-full text-white!"
      />
    </div>
  </section>
</template>
