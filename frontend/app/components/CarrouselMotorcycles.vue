<script setup lang="ts">
import { MotorcycleCategory, type IMotorcycle } from '~/types/motorcycles'

defineProps<{
  items: IMotorcycle[]
}>()
const emit = defineEmits<{
  (e: 'selected', _id: string, imgUrl: string): void
}>()

const route = useRoute()
const isOnComparisonPage = computed(() => route.path === '/comparo')

const CATEGORY_LABELS: Record<MotorcycleCategory, string> = {
  [MotorcycleCategory.SPORTSBIKE]: 'Sportive',
  [MotorcycleCategory.ROADSTER]: 'Roadster',
  [MotorcycleCategory.ADVENTURE]: 'Trail',
  [MotorcycleCategory.CUSTOM]: 'Custom',
  [MotorcycleCategory.TOURING]: 'Routière',
  [MotorcycleCategory.SPORT_TOURING]: 'Sport-GT',
  [MotorcycleCategory.SUPERMOTARD]: 'Supermotard'
}
function categoryLabel(category: MotorcycleCategory) {
  return CATEGORY_LABELS[category] ?? category
}

function handleCompareClick(itemId: string, imgUrl: string) {
  if (isOnComparisonPage.value) {
    emit('selected', itemId, imgUrl ? imgUrl : '')
  } else {
    navigateTo('/comparo')
  }
}
</script>
<template>
  <UCarousel
    v-slot="{ item }"
    loop
    dots
    arrows
    :items="items"
    :ui="{
      viewport:
        'px-4 py-4 [mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]',
      container: 'flex items-stretch h-full',
      item: 'flex-none px-2 sm:px-3 self-stretch',
      // Keep the arrows inside the rail at every breakpoint: the theme default
      // pushes them off-screen (sm:-start-12 / sm:-end-12), which the page's
      // overflow-x-hidden then clips once the rail is full-bleed.
      prev: 'start-2 sm:start-4',
      next: 'end-2 sm:end-4'
    }"
  >
    <article
      class="relative mx-2 flex h-full w-[240px] flex-col overflow-hidden rounded-lg border border-(--border-gray) bg-(--background) transition-colors duration-200 select-none focus-within:border-(--ui-primary) hover:border-(--ui-primary)"
    >
      <div class="flex items-center justify-between px-3.5 pt-3">
        <span class="flex items-center gap-2 text-xs font-semibold text-(--label-text)">
          <img
            v-if="item.brand?.icon"
            :src="item.brand.icon"
            :alt="item.brand.name"
            width="20"
            height="20"
            class="size-5 rounded-md object-contain"
          />
          <span
            v-else
            class="grid size-5 place-items-center rounded-md bg-(--ui-primary) text-[11px] font-bold text-white"
          >{{ item.brand?.name?.[0] }}</span>
          {{ item.brand?.name }}
        </span>
        <span
          v-if="item.isAvailableA2"
          class="flex items-center gap-1 rounded-md border border-(--border-gray) bg-(--background-secondary) px-2 py-0.5 text-[10px] font-bold tracking-wide text-(--label-text)"
          ><UIcon name="i-lucide-badge-check" class="size-3" aria-hidden="true" />A2</span
        >
        <span
          v-else
          class="rounded-md border border-(--border-gray) bg-(--background-secondary) px-2 py-0.5 text-[10px] font-bold tracking-wide text-(--label-text) uppercase"
          >{{ categoryLabel(item.category) }}</span
        >
      </div>

      <!-- Always 2 lines tall so the image and specs line up across cards. -->
      <h5 class="mx-3.5 mt-2 line-clamp-2 min-h-[2lh] text-base/snug font-bold">
        <!-- Stretched link: keyboard-focusable, covers the card via ::after. -->
        <NuxtLink
          :to="`/motorcycle/${item._id}`"
          class="cursor-pointer after:absolute after:inset-0 after:content-[''] focus:outline-none"
        >
          {{ item.name }}
        </NuxtLink>
      </h5>
      <span class="mx-3.5 text-[13px] font-medium text-(--label-text)">{{ item.year }}</span>

      <img
        v-if="item.imageUrl"
        :src="motorcycleImage(item.imageUrl)"
        width="240"
        height="128"
        :alt="item.name"
        class="my-2 h-32 w-full object-contain"
        loading="lazy"
        @error="restoreMotorcycleImage($event, item.imageUrl)"
      />
      <div v-else class="my-2 flex h-32 w-full items-center justify-center">
        <UIcon name="i-lucide-bike" class="size-14 text-(--label-text) opacity-40" aria-hidden="true" />
      </div>

      <div class="specgrid mt-3">
        <div class="cell">
          <span class="val">{{ item.horsePower }}</span>
          <span class="lab">ch</span>
        </div>
        <div class="cell">
          <span class="val">{{ item.torque }}</span>
          <span class="lab">Nm</span>
        </div>
        <div class="cell">
          <span class="val">{{ item.weight }}</span>
          <span class="lab">kg</span>
        </div>
        <div class="cell">
          <span class="val">{{ item.price }} €</span>
          <span class="lab">prix</span>
        </div>
      </div>

      <div class="flex items-center justify-between px-3.5 py-3">
        <span class="text-[11px] text-(--label-text)"
          >{{ item.numberOfComparison ?? 0 }} comparaisons</span
        >
        <div class="relative z-10" @click.stop>
          <UButton
            size="sm"
            color="primary"
            class="cursor-pointer rounded-full text-white"
            icon="i-lucide-arrow-left-right"
            aria-label="Comparer cette moto"
            @click.stop="handleCompareClick(item._id, item.imageUrl ? item.imageUrl : '')"
          />
        </div>
      </div>
    </article>
  </UCarousel>
</template>

<style scoped>
article {
  background:
    radial-gradient(
      circle at top right,
      color-mix(in srgb, var(--ui-primary) 8%, transparent),
      transparent 55%
    ),
    radial-gradient(
      circle at bottom left,
      color-mix(in srgb, var(--ui-primary) 5%, transparent),
      transparent 55%
    ),
    var(--background);
}

.specgrid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px;
  background: var(--border-gray);
}

.specgrid .cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 4px;
  background: var(--input-background);
}

.val {
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.lab {
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--label-text);
}
</style>
