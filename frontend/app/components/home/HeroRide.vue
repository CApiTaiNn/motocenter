<script setup lang="ts">
import { useConnexionModal } from '~/composables/useConnexionModal'
import { useAuth } from '~/composables/useAuth'

defineProps<{ motorcycles: number | null; brands: number | null }>()

const { isAuthenticated } = useAuth()
const connexionModal = useConnexionModal()

// The film is chosen in the browser: the server cannot know the screen shape.
// Until then, and for visitors who ask for less motion or to save data, the
// still picture shows alone.
const film = ref<'desktop' | 'mobile' | null>(null)
const video = ref<HTMLVideoElement | null>(null)

// Where the leading rider is in each frame of the film, from 0 to 1 on each
// axis, and how visible the frame is. Written by scripts/render-hero-video.cjs.
type Track = { fps: number; frames: [x: number, y: number, fade: number][] }
const track = shallowRef<Track | null>(null)
const tag = ref<HTMLElement | null>(null)

// One figure per camera shot, hung on the leading bike. Maker's data for the
// GSX-R 750 shown in the film.
const SHOT_SECONDS = 4.5
const FIGURES = [
  { value: 'GSX-R 750', caption: 'Suzuki' },
  { value: '150 ch', caption: 'Puissance' },
  { value: '86 Nm', caption: 'Couple' },
  { value: '190 kg', caption: 'Poids' }
]
const figure = ref(0)

let frameRequest = 0
const followBike = () => {
  const el = video.value
  const data = track.value
  if (el && data && tag.value && el.videoWidth) {
    const at = data.frames[Math.floor(el.currentTime * data.fps) % data.frames.length]!
    // The film covers the hero: scaled up to fill it, centred, edges cropped.
    const scale = Math.max(el.clientWidth / el.videoWidth, el.clientHeight / el.videoHeight)
    const x = (el.clientWidth - el.videoWidth * scale) / 2 + at[0] * el.videoWidth * scale
    const y = (el.clientHeight - el.videoHeight * scale) / 2 + at[1] * el.videoHeight * scale
    tag.value.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    tag.value.style.opacity = String(at[2])
    figure.value = Math.floor(el.currentTime / SHOT_SECONDS) % FIGURES.length
  }
  frameRequest = requestAnimationFrame(followBike)
}

// Vue adds `muted` too late for the browser's autoplay check, so the film is
// muted and started by hand. A refusal (battery saver) leaves the poster.
watch(video, (el) => {
  if (!el) return
  el.muted = true
  el.play().catch(() => {})
})

onMounted(async () => {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection?.saveData
  if (!saveData && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // The film waits for the browser to be idle: the text and the still
    // picture come first.
    const start = async () => {
      const shape = window.matchMedia('(max-aspect-ratio: 1/1)').matches ? 'mobile' : 'desktop'
      film.value = shape
      track.value = await $fetch<Track>(`/videos/hero-${shape}.track.json`).catch(() => null)
      frameRequest = requestAnimationFrame(followBike)
    }
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 })
    else setTimeout(start, 300)
  }
  // The films are rendered from the 3D scene by scripts/render-hero-video.cjs,
  // which needs the scene in the page. Development only: not in the build.
  if (import.meta.dev) {
    const { createHeroBikeScene } = await import('~/utils/heroBikeScene')
    Object.assign(window, { __createHeroBikeScene: createHeroBikeScene })
  }
})

onBeforeUnmount(() => cancelAnimationFrame(frameRequest))

const formatNumber = (n: number) => n.toLocaleString('fr-FR')
</script>

<template>
  <!-- Always dark, in both themes: the film is set in a dark room. -->
  <section
    class="relative isolate flex h-[calc(100svh-4rem)] min-h-[520px] flex-col justify-center overflow-hidden bg-black px-[10%] text-white max-lg:justify-start max-lg:px-[5%] max-lg:pt-[12vh]"
  >
    <picture>
      <source media="(max-aspect-ratio: 1/1)" srcset="/videos/hero-mobile.jpg" />
      <img
        src="/videos/hero-desktop.jpg"
        alt=""
        fetchpriority="high"
        class="absolute inset-0 -z-30 size-full object-cover"
      />
    </picture>
    <!-- Muted and inline: the conditions browsers set for autoplay. If it is
         still refused, the poster stays. -->
    <video
      v-if="film"
      ref="video"
      :key="film"
      class="absolute inset-0 -z-20 size-full object-cover"
      :poster="`/videos/hero-${film}.jpg`"
      autoplay
      muted
      loop
      playsinline
      preload="auto"
      aria-hidden="true"
    >
      <source :src="`/videos/hero-${film}.webm`" type="video/webm" />
      <source :src="`/videos/hero-${film}.mp4`" type="video/mp4" />
    </video>
    <!-- Figure hung on the leading bike. Decorative: it changes with each shot. -->
    <div
      v-if="track"
      ref="tag"
      class="fx-tag pointer-events-none absolute top-0 left-0 -z-10 opacity-0"
      aria-hidden="true"
    >
      <span class="fx-tag-dot" />
      <div class="fx-tag-label flex flex-col whitespace-nowrap">
        <span class="font-['krona-one'] text-xl max-lg:text-base">{{ FIGURES[figure]?.value }}</span>
        <span class="text-xs tracking-[0.14em] text-white/60 uppercase">
          {{ FIGURES[figure]?.caption }}
        </span>
      </div>
    </div>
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

/* The tag's origin is the point it follows: a dot there, then a thin line up
   to the figure. */
.fx-tag {
  will-change: transform, opacity;
}
.fx-tag-dot {
  position: absolute;
  top: -3px;
  left: -3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ui-primary);
}
.fx-tag-label {
  position: absolute;
  bottom: 8px;
  left: 0;
  padding: 0 0 26px 12px;
  border-left: 1px solid rgb(255 255 255 / 0.55);
}
</style>
