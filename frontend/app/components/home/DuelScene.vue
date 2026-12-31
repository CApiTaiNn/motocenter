<script setup lang="ts">
import type { IMotorcycle } from '~/types/motorcycles'

// The two bikes come from the homepage's motorcycle fetch: real figures.
const props = defineProps<{ bikes: IMotorcycle[] }>()

const scene = ref<HTMLElement | null>(null)
const { progress } = useScrollScene(scene)

const left = computed(() => props.bikes[0])
const right = computed(() => props.bikes[1])

type Spec = 'horsePower' | 'torque' | 'weight' | 'price'
const SPECS: { key: Spec; label: string; unit: string; lowerWins?: boolean }[] = [
  { key: 'horsePower', label: 'Puissance', unit: 'ch' },
  { key: 'torque', label: 'Couple', unit: 'Nm' },
  { key: 'weight', label: 'Poids', unit: 'kg', lowerWins: true },
  { key: 'price', label: 'Prix', unit: '€', lowerWins: true }
]

// The bikes arrive during the first quarter of the scroll, then each row
// fills in turn.
const ENTER_END = 0.25
const ROW_SPAN = 0.15
const rows = computed(() =>
  SPECS.map((spec, i) => {
    const a = Number(left.value?.[spec.key] ?? 0)
    const b = Number(right.value?.[spec.key] ?? 0)
    const t = Math.min(
      Math.max((progress.value - ENTER_END - i * ROW_SPAN) / ROW_SPAN, 0),
      1
    )
    const max = Math.max(a, b) || 1
    const done = t === 1
    const aWins = spec.lowerWins ? a < b : a > b
    const bWins = spec.lowerWins ? b < a : b > a
    return {
      ...spec,
      a: Math.round(a * t),
      b: Math.round(b * t),
      aWidth: `${(a / max) * t * 100}%`,
      bWidth: `${(b / max) * t * 100}%`,
      aWins: done && aWins,
      bWins: done && bWins,
      shown: t > 0
    }
  })
)

const formatNumber = (n: number) => n.toLocaleString('fr-FR')
const bikeName = (bike?: IMotorcycle) =>
  bike ? `${bike.brand?.name ?? ''} ${bike.name}`.trim() : ''
</script>

<template>
  <section v-if="left && right" ref="scene" class="fx-scene h-[340vh]">
    <div class="fx-stage flex flex-col items-center justify-center gap-8 px-[5%] max-lg:gap-5">
      <h2 class="text-center max-lg:text-xl!">
        {{ bikeName(left) }}
        <span class="text-(--ui-primary)">contre</span>
        {{ bikeName(right) }}
      </h2>

      <div class="grid w-full max-w-5xl grid-cols-2 items-end gap-6">
        <NuxtLink :to="`/motorcycle/${left._id}`" class="fx-bike fx-bike-left">
          <img :src="motorcycleImage(left.imageUrl)" :alt="bikeName(left)" class="h-[26vh] w-full object-contain max-lg:h-[18vh]" @error="restoreMotorcycleImage($event, left.imageUrl)" />
        </NuxtLink>
        <NuxtLink :to="`/motorcycle/${right._id}`" class="fx-bike fx-bike-right">
          <img :src="motorcycleImage(right.imageUrl)" :alt="bikeName(right)" class="h-[26vh] w-full object-contain max-lg:h-[18vh]" @error="restoreMotorcycleImage($event, right.imageUrl)" />
        </NuxtLink>
      </div>

      <dl class="flex w-full max-w-3xl flex-col gap-4 max-lg:gap-3">
        <div
          v-for="row in rows"
          :key="row.key"
          class="grid grid-cols-[1fr_auto_1fr] items-center gap-4 transition-opacity duration-300 max-lg:gap-2"
          :class="row.shown ? 'opacity-100' : 'opacity-0'"
        >
          <dd class="flex items-center justify-end gap-3 max-lg:gap-2">
            <span
              class="font-['krona-one'] text-xl tabular-nums max-lg:text-sm"
              :class="row.aWins && 'text-(--ui-primary)'"
            >
              {{ formatNumber(row.a) }}
            </span>
            <span class="flex h-2 w-full max-w-56 justify-end bg-(--background-secondary)">
              <span
                class="h-full"
                :class="row.aWins ? 'bg-(--ui-primary)' : 'bg-(--label-text)'"
                :style="{ width: row.aWidth }"
              />
            </span>
          </dd>
          <dt class="w-28 text-center text-sm text-(--label-text) max-lg:w-20 max-lg:text-xs">
            {{ row.label }} ({{ row.unit }})
          </dt>
          <dd class="flex items-center gap-3 max-lg:gap-2">
            <span class="flex h-2 w-full max-w-56 bg-(--background-secondary)">
              <span
                class="h-full"
                :class="row.bWins ? 'bg-(--ui-primary)' : 'bg-(--label-text)'"
                :style="{ width: row.bWidth }"
              />
            </span>
            <span
              class="font-['krona-one'] text-xl tabular-nums max-lg:text-sm"
              :class="row.bWins && 'text-(--ui-primary)'"
            >
              {{ formatNumber(row.b) }}
            </span>
          </dd>
        </div>
      </dl>

      <UButton size="xl" color="primary" class="fx-cta px-8 text-white" to="/comparo">
        Comparer deux autres motos
      </UButton>
    </div>
  </section>
</template>

<style scoped>
/* 0 to 1 over the first quarter of the scene. */
.fx-scene {
  --enter: clamp(0, calc(var(--p) / 0.25), 1);
}
.fx-bike {
  opacity: var(--enter);
  will-change: transform;
}
.fx-bike-left {
  transform: translateX(calc((1 - var(--enter)) * -60vw));
}
.fx-bike-right {
  transform: translateX(calc((1 - var(--enter)) * 60vw));
}
.fx-cta {
  opacity: clamp(0, calc((var(--p) - 0.85) / 0.1), 1);
}
</style>
