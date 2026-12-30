<script setup lang="ts">
import { createHeroBikeScene } from '~/utils/heroBikeScene'

// Told to the parent so it can show the photo when WebGL is not available.
const emit = defineEmits<{ (e: 'failed'): void }>()

const canvas = ref<HTMLCanvasElement | null>(null)
let scene: Awaited<ReturnType<typeof createHeroBikeScene>> | null = null
let observer: IntersectionObserver | null = null
let onScreen = true

const sync = () => {
  if (onScreen && !document.hidden) scene?.start()
  else scene?.stop()
}

onMounted(async () => {
  if (!canvas.value) return
  try {
    scene = await createHeroBikeScene(canvas.value, {
      // Reduced motion: one still frame of the first shot.
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    })
  } catch (e) {
    console.warn('3D hero unavailable', e)
    emit('failed')
    return
  }
  // No rendering while the hero is off screen or the tab is in the background.
  observer = new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting
    sync()
  })
  observer.observe(canvas.value)
  document.addEventListener('visibilitychange', sync)
  sync()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', sync)
  observer?.disconnect()
  scene?.dispose()
  scene = null
})
</script>

<template>
  <canvas ref="canvas" class="absolute inset-0 size-full" aria-hidden="true" />
</template>
