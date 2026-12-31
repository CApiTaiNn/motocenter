<script setup lang="ts">
import type { IMotorcycle } from '~/types/motorcycles'

const props = defineProps<{ bikes: IMotorcycle[] }>()

// Vertical scroll moves the row sideways; one more bike, a little more scroll.
const scene = ref<HTMLElement | null>(null)
const { settled } = useScrollScene(scene)
const sceneHeight = computed(() => `calc(100vh + ${props.bikes.length * 40}vh)`)

const formatNumber = (n?: number) => (n == null ? '' : n.toLocaleString('fr-FR'))
</script>

<template>
  <section ref="scene" class="fx-scene" :style="{ height: sceneHeight }">
    <div class="fx-stage flex flex-col justify-center gap-8 max-lg:gap-5">
      <h2 class="px-[10%] max-lg:px-[5%]">Les motos les plus comparées</h2>

      <ol class="fx-track flex w-max gap-6 px-[10%] max-lg:gap-4 max-lg:px-[5%]">
        <li v-for="(bike, i) in bikes" :key="bike._id">
          <NuxtLink
            :to="`/motorcycle/${bike._id}`"
            class="fx-card group relative flex h-full w-[min(78vw,420px)] flex-col gap-4 overflow-hidden rounded-lg border border-(--border-gray) bg-(--background) p-6"
          >
            <span class="fx-outline absolute top-4 right-5 text-6xl" aria-hidden="true">
              {{ String(i + 1).padStart(2, '0') }}
            </span>
            <img
              v-if="bike.imageUrl"
              :src="motorcycleImage(bike.imageUrl)"
              :alt="`${bike.brand?.name ?? ''} ${bike.name}`"
              loading="lazy"
              class="h-[26vh] w-full object-contain transition-transform duration-500 ease-out group-hover:translate-x-3 group-hover:scale-105"
              @error="restoreMotorcycleImage($event, bike.imageUrl)"
            />
            <div class="flex flex-col">
              <span class="text-sm text-(--label-text)">{{ bike.brand?.name }} · {{ bike.year }}</span>
              <span class="text-2xl font-semibold">{{ bike.name }}</span>
            </div>
            <dl class="grid grid-cols-4 gap-2 border-t border-(--border-gray) pt-4 tabular-nums max-sm:grid-cols-2">
              <div class="flex flex-col">
                <dt class="text-xs text-(--label-text)">Puissance</dt>
                <dd class="font-semibold">{{ bike.horsePower }} ch</dd>
              </div>
              <div class="flex flex-col">
                <dt class="text-xs text-(--label-text)">Couple</dt>
                <dd class="font-semibold">{{ bike.torque }} Nm</dd>
              </div>
              <div class="flex flex-col">
                <dt class="text-xs text-(--label-text)">Poids</dt>
                <dd class="font-semibold">{{ bike.weight }} kg</dd>
              </div>
              <div class="flex flex-col">
                <dt class="text-xs text-(--label-text)">Prix</dt>
                <dd class="font-semibold whitespace-nowrap">{{ formatNumber(bike.price) }} €</dd>
              </div>
            </dl>
          </NuxtLink>
        </li>
      </ol>

      <div v-if="!settled" class="mx-[10%] h-px bg-(--border-gray) max-lg:mx-[5%]" aria-hidden="true">
        <div class="fx-bar h-full bg-(--ui-primary)" />
      </div>
    </div>
  </section>
</template>

<style scoped>
/* 100% is the row's own width: at --p = 1 its right edge meets the screen's. */
.fx-track {
  transform: translateX(calc(var(--p) * (100vw - 100%)));
  will-change: transform;
}
.fx-bar {
  width: calc(var(--p) * 100%);
}
/* Once played, the row is browsed by hand. */
.fx-settled .fx-stage {
  overflow-x: auto;
  scroll-snap-type: x proximity;
}
.fx-settled .fx-track {
  transform: none;
}
.fx-settled .fx-track > li {
  scroll-snap-align: center;
}
</style>
