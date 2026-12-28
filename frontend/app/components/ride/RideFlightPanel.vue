<script setup lang="ts">
import type { RouteColoring } from '~/composables/useRouteColoring'
import type { IRide } from '~/types/ride'
import type { IRouteClass } from '~/utils/rideProfile'

const props = defineProps<{
  ride: IRide
  length: number // Longueur du tracé, en mètres
  progress: number // Distance survolée, en mètres
  isPlaying: boolean
  slopeState: 'loading' | 'ready' | 'error'
  legend: IRouteClass[]
}>()
const emit = defineEmits<{
  play: []
  pause: []
  seek: [distance: number]
  overview: []
  close: []
}>()
const coloring = defineModel<RouteColoring>('coloring', { required: true })

const colorings = computed(() => [
  { value: 'slope' as const, label: 'Pente', disabled: props.slopeState !== 'ready' },
  { value: 'bends' as const, label: 'Virages', disabled: false },
  { value: 'plain' as const, label: 'Uni', disabled: false }
])

const summary = computed(() => {
  const { start_town: start, end_town: end, distance, duration } = props.ride
  const hours = Math.floor(duration)
  const minutes = Math.round((duration - hours) * 60)
  const time = hours ? `${hours} h ${minutes} min` : `${minutes} min`
  return `${start} → ${end} · ${distance.toLocaleString('fr-FR')} km · ${time}`
})

const km = (meters: number) =>
  (meters / 1000).toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })

const seek = (value: number | number[] | undefined) => {
  if (typeof value === 'number') emit('seek', value)
}

// Le focus suit la balade choisie, pour le clavier et les lecteurs d'écran
const panel = ref<HTMLElement | null>(null)
const focusPanel = () => panel.value?.focus({ preventScroll: true })
onMounted(focusPanel)
watch(() => props.ride._id, focusPanel)
</script>

<template>
  <section
    ref="panel"
    tabindex="-1"
    :aria-label="`Balade ${props.ride.title}`"
    class="absolute inset-x-3 bottom-10 mx-auto flex max-w-4xl flex-col gap-3 rounded-xl bg-black/70 p-3 text-white backdrop-blur-sm outline-none"
  >
    <header class="flex items-start gap-3">
      <div class="min-w-0 flex-1">
        <p class="truncate text-base! font-semibold!">{{ props.ride.title }}</p>
        <p class="truncate text-xs! opacity-80">{{ summary }}</p>
      </div>
      <div class="flex shrink-0 gap-2">
        <slot name="actions"></slot>
        <UButton
          icon="i-lucide-x"
          aria-label="Fermer la balade"
          color="neutral"
          variant="solid"
          size="sm"
          class="cursor-pointer"
          @click="emit('close')"
        />
      </div>
    </header>

    <!-- Pendant le survol, un petit écran garde la place pour la vue -->
    <div
      class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
      :class="{ 'max-md:hidden': props.isPlaying }"
    >
      <div
        role="group"
        aria-label="Couleur du tracé"
        class="flex rounded-lg bg-white/15 p-0.5"
      >
        <button
          v-for="option in colorings"
          :key="option.value"
          type="button"
          :disabled="option.disabled"
          :aria-pressed="coloring === option.value"
          class="cursor-pointer rounded-md px-3 py-1.5 font-medium disabled:cursor-not-allowed disabled:opacity-50"
          :class="{ 'bg-white text-black': coloring === option.value }"
          @click="coloring = option.value"
        >
          {{ option.label }}
        </button>
      </div>
      <ul v-if="props.legend.length" class="flex flex-wrap gap-x-3 gap-y-1">
        <li
          v-for="item in props.legend"
          :key="item.label"
          class="flex items-center gap-1.5"
        >
          <span
            class="h-1.5 w-4 rounded-full"
            :style="{ backgroundColor: item.color }"
          ></span>
          {{ item.label }}
        </li>
      </ul>
      <span v-else-if="props.slopeState === 'error'" class="opacity-80">
        Pente indisponible : les altitudes n'ont pas pu être chargées.
      </span>
    </div>

    <div class="flex items-center gap-3 max-md:flex-wrap">
      <UButton
        :icon="props.isPlaying ? 'i-lucide-pause' : 'i-lucide-play'"
        :label="props.isPlaying ? 'Pause' : 'Survoler'"
        size="lg"
        class="cursor-pointer text-white!"
        @click="props.isPlaying ? emit('pause') : emit('play')"
      />
      <USlider
        :model-value="props.progress"
        :min="0"
        :max="props.length"
        :step="10"
        aria-label="Position sur la balade"
        class="min-w-0 flex-1"
        @update:model-value="seek"
      />
      <span class="text-xs whitespace-nowrap tabular-nums">
        {{ km(props.progress) }} / {{ km(props.length) }} km
      </span>
      <UButton
        icon="i-lucide-scan"
        label="Vue d'ensemble"
        color="neutral"
        variant="solid"
        size="sm"
        class="cursor-pointer max-md:w-full max-md:justify-center"
        :class="{ 'max-md:hidden': props.isPlaying }"
        @click="emit('overview')"
      />
    </div>
  </section>
</template>
