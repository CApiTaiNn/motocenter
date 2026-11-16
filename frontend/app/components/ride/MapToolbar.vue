<script setup lang="ts">
import type { MapItem } from '~/types/ride'
import type { IQuickFilters } from '~/utils/rideFilters'

defineProps<{ mapItems: MapItem[] }>()
const emit = defineEmits<{ 'toggle-filters': [] }>()

const baseLayerId = defineModel<string>('baseLayerId', { required: true })
const search = defineModel<string>('search', { required: true })
const quick = defineModel<IQuickFilters>('quick', { required: true })

const quickButtons: { key: keyof IQuickFilters; icon: string; label: string }[] = [
  { key: 'short', icon: 'i-lucide-clock', label: '-1h30' },
  { key: 'near', icon: 'i-lucide-route', label: '-50km' },
  { key: 'favourites', icon: 'i-lucide-heart', label: 'Coups de coeur' },
  { key: 'recent', icon: 'i-lucide-history', label: 'Les plus récentes' },
  { key: 'events', icon: 'i-lucide-calendar-days', label: 'Événement' }
]
</script>

<template>
  <div
    class="filters pointer-events-auto absolute top-[15px] left-[15px] z-1001 flex max-w-[calc(100%-30px)] flex-col gap-2 rounded-xl border border-(--border-gray) bg-(--background)/90 p-2 shadow-(--shadow-lg) backdrop-blur-md max-md:top-2 max-md:left-2 max-md:max-w-[calc(100%-16px)] max-md:gap-1.5 max-md:p-1.5"
  >
    <!-- Ligne principale : fond de carte, recherche, ouverture des filtres -->
    <div class="flex flex-wrap items-center gap-2 max-md:flex-nowrap max-md:gap-1.5">
      <USelect
        v-model="baseLayerId"
        :items="mapItems"
        value-key="id"
        class="w-40 max-md:w-28 max-md:text-xs"
        icon="i-lucide-layers"
        color="neutral"
        variant="subtle"
      />

      <UInput
        v-model="search"
        color="neutral"
        placeholder="Rechercher une balade..."
        icon="i-lucide-search"
        class="max-md:min-w-0 max-md:flex-1 max-md:text-xs"
      />

      <UButton
        icon="i-lucide-sliders-horizontal"
        color="primary"
        variant="solid"
        class="cursor-pointer text-white! max-md:px-2 max-md:text-xs"
        @click="emit('toggle-filters')"
      >
        <span class="max-md:sr-only">Filtres</span>
      </UButton>
    </div>

    <!-- Filtres rapides : une seule ligne qui défile sur mobile, pour garder la carte visible -->
    <div class="flex flex-wrap items-center gap-2 max-md:scrollbar-none max-md:flex-nowrap max-md:gap-1.5 max-md:overflow-x-auto">
      <UButton
        v-for="button in quickButtons"
        :key="button.key"
        :icon="button.icon"
        size="sm"
        :color="quick[button.key] ? 'primary' : 'neutral'"
        :variant="quick[button.key] ? 'solid' : 'subtle'"
        class="shrink-0 cursor-pointer max-md:px-2 max-md:py-1 max-md:text-xs"
        :class="quick[button.key] ? 'text-white!' : ''"
        @click="quick = { ...quick, [button.key]: !quick[button.key] }"
      >
        {{ button.label }}
      </UButton>
    </div>
  </div>
</template>
