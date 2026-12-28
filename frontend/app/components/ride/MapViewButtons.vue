<script setup lang="ts">
defineProps<{ isFullScreen: boolean }>()
const emit = defineEmits<{ 'toggle-full-screen': [] }>()
const isFlat = defineModel<boolean>('isFlat', { required: true })
</script>

<template>
  <UButton
    :label="isFlat ? '3D' : '2D'"
    :aria-label="isFlat ? 'Passer la carte en 3D' : 'Passer la carte en 2D'"
    color="neutral"
    variant="solid"
    size="sm"
    class="pointer-events-auto cursor-pointer font-bold"
    @click="isFlat = !isFlat"
  />
  <UButton
    :icon="isFullScreen ? 'i-lucide-minimize' : 'i-lucide-maximize'"
    :aria-label="isFullScreen ? 'Quitter le plein écran' : 'Afficher la carte en plein écran'"
    color="neutral"
    variant="solid"
    size="sm"
    class="pointer-events-auto cursor-pointer"
    @click="emit('toggle-full-screen')"
  />
</template>
