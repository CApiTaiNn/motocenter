<script setup lang="ts">
import { ref } from 'vue'
import type { IRide } from '~/types/ride.js'
import CardRide from './CardRide.vue'

interface IProps {
  filteredRides: IRide[]
  colorMap: Record<string, string>
  loading?: boolean
}

const props = defineProps<IProps>()
const emit = defineEmits<{ select: [rideId: string]; flyover: [rideId: string] }>()
const isSidebarOpen = ref(false) // État du volet latéral (ouvert/fermé)

// Clic sur une balade de la liste : on la sélectionne sur la carte (centrage +
// tracé) et on referme le volet pour la laisser visible.
const selectRide = (rideId: string) => {
  emit('select', rideId)
  isSidebarOpen.value = false
}

const flyOverRide = (rideId: string) => {
  emit('flyover', rideId)
  isSidebarOpen.value = false
}
</script>

<template>
  <div
    class="sidebar absolute top-[80px] right-0 bottom-[20px] z-1020 flex w-[34dvw] rounded-l-xl rounded-r-none border-l border-solid border-gray-300 bg-(--background) backdrop-blur-sm transition-transform duration-300 ease-in-out max-lg:w-[51dvw]! max-md:inset-y-2 max-md:w-[85dvw]!"
    :class="isSidebarOpen ? 'translate-x-0' : 'translate-x-full'"
  >
    <div class="absolute top-1/2 -left-9 z-1002 -translate-y-1/2">
      <UButton
        :icon="
          isSidebarOpen ? 'i-lucide-chevron-right' : 'i-lucide-chevron-left'
        "
        :aria-label="
          isSidebarOpen
            ? 'Fermer la liste des balades'
            : 'Ouvrir la liste des balades'
        "
        size="xl"
        color="neutral"
        variant="subtle"
        class="h-16 w-9 cursor-pointer justify-center rounded-l-xl rounded-r-none border border-r-0 border-(--border-gray) bg-(--background) text-(--ui-primary)! shadow-(--shadow-lg) transition-colors hover:bg-(--ui-primary) hover:text-white!"
        @click="isSidebarOpen = !isSidebarOpen"
      />
    </div>

    <div class="flex-1 overflow-y-auto p-6 font-sans max-md:p-3">
      <div class="mb-5 flex items-center gap-2 border-b border-(--border-gray) pb-3 max-md:mb-3 max-md:pb-2">
        <UIcon name="i-lucide-route" class="size-5 shrink-0 text-(--ui-primary)" aria-hidden="true" />
        <h3 class="text-lg font-bold text-(--text-color) max-md:text-base">Balades</h3>
        <UBadge color="neutral" variant="subtle" size="sm" class="ml-auto rounded-full font-semibold">
          {{ props.filteredRides.length }}
        </UBadge>
      </div>
      <div class="flex flex-col gap-6 pb-6 max-md:gap-2.5 max-md:pb-3">
        <template v-if="props.loading">
          <USkeleton
            v-for="n in 4"
            :key="n"
            class="h-[124px] w-full rounded-xl max-md:h-[92px]"
          />
        </template>

        <div
          v-else-if="props.filteredRides.length === 0"
          class="flex flex-col items-center gap-2 py-12 text-center text-(--text-color)/60"
        >
          <UIcon name="i-lucide-route-off" class="size-8" aria-hidden="true" />
          <p class="text-sm">Aucune balade trouvée</p>
        </div>

        <template v-else>
          <div
            v-for="ride in props.filteredRides"
            :key="ride._id"
            class="h-auto w-full zoom-[0.92] rounded-xl max-md:zoom-100"
          >
            <CardRide
              :ride="ride"
              :color="props.colorMap[ride._id]"
              @select="selectRide"
              @flyover="flyOverRide"
              @update:like="(newCount) => (ride.like = newCount)"
              @update:participants="
                (newList) => (ride.participating_user = newList)
              "
            />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
