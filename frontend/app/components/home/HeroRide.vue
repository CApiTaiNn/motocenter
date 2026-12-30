<script setup lang="ts">
import { useConnexionModal } from '~/composables/useConnexionModal'
import { useAuth } from '~/composables/useAuth'

defineProps<{ motorcycles: number | null; brands: number | null }>()

const { isAuthenticated } = useAuth()
const connexionModal = useConnexionModal()

const noWebgl = ref(false)
const formatNumber = (n: number) => n.toLocaleString('fr-FR')
</script>

<template>
  <!-- Always dark, in both themes: the scene is a dark room. -->
  <section
    class="relative isolate flex h-[calc(100svh-4rem)] min-h-[520px] flex-col justify-center overflow-hidden bg-black px-[10%] text-white max-lg:justify-start max-lg:px-[5%] max-lg:pt-[12vh]"
  >
    <HeroBike3D v-if="!noWebgl" class="-z-20" @failed="noWebgl = true" />
    <img
      v-else
      src="/images/accueil/R1_fond.png"
      alt=""
      class="absolute right-[8%] bottom-[8%] -z-20 w-[min(46%,600px)] max-lg:right-1/2 max-lg:w-[80%] max-lg:translate-x-1/2"
    />
    <!-- Keeps the text readable where the scene is bright. -->
    <div class="fx-scrim absolute inset-0 -z-10" aria-hidden="true" />

    <div class="flex max-w-xl flex-col gap-6 max-lg:items-center max-lg:text-center">
      <h1 class="text-white!">
        <template v-if="motorcycles && brands">
          Comparez
          <span class="text-(--ui-primary)">{{ formatNumber(motorcycles) }} motos</span>
          de {{ formatNumber(brands) }} marques
        </template>
        <template v-else>
          Comparez <span class="text-(--ui-primary)">deux motos</span>
        </template>
      </h1>
      <div class="flex flex-row flex-wrap items-center gap-4 max-lg:justify-center">
        <UButton size="xl" color="primary" class="px-8 text-white" to="/comparo">
          Comparer deux motos
        </UButton>
        <UButton
          v-if="!isAuthenticated"
          size="xl"
          color="neutral"
          variant="outline"
          class="cursor-pointer px-8"
          trailing-icon="i-lucide-arrow-right"
          @click="connexionModal.open()"
        >
          Se connecter
        </UButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* A scrim under the text and a vignette that darkens the corners. */
.fx-scrim {
  background:
    radial-gradient(ellipse at 60% 55%, transparent 45%, rgb(0 0 0 / 0.6) 100%),
    linear-gradient(to right, rgb(0 0 0 / 0.75), transparent 55%);
}
@media (max-width: 1024px) {
  .fx-scrim {
    background:
      radial-gradient(ellipse at 50% 65%, transparent 45%, rgb(0 0 0 / 0.6) 100%),
      linear-gradient(to bottom, rgb(0 0 0 / 0.8), transparent 50%);
  }
}
</style>
