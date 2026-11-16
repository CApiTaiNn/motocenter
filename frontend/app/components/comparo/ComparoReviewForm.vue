<script setup lang="ts">
import { useAuth } from '~/composables/useAuth'
import { useConnexionModal } from '~/composables/useConnexionModal'

defineProps<{
  options: { label: string; value: string }[]
  placeholder?: string
  isPosting: boolean
  messagePosted: boolean
}>()

const emit = defineEmits<{ submit: [] }>()

const draft = defineModel<{ motorcycleId: string; content: string }>({
  required: true
})

const { isAuthenticated } = useAuth()
const { open } = useConnexionModal()
</script>

<template>
  <div class="relative mx-[25%] my-12 min-h-100 w-1/2 rounded-2xl border border-(--border-gray) max-lg:mx-[12%]! max-lg:min-h-auto! max-lg:w-[76%]! max-md:mx-4! max-md:my-6! max-md:w-auto!">
    <div v-if="!isAuthenticated" class="absolute top-1/2 left-1/2 z-10 -translate-1/2 text-center max-lg:flex! max-lg:w-[90%]! max-lg:flex-col max-lg:items-center! max-lg:gap-4">
      <h3 class="m-6 w-[400px] text-center max-lg:w-auto! max-lg:text-lg!">
        Rejoignez la communauté pour débattre et partager vos avis sur
        ces motos !
      </h3>
      <UButton
        color="neutral"
        class="self-end rounded-4xl p-2 text-xs"
        size="xl"
        @click="open()"
        >Se connecter
      </UButton>
    </div>
    <div
      v-if="!messagePosted"
      class="flex h-full min-h-100 flex-col justify-between p-8 max-lg:min-h-auto! max-lg:p-4!"
      :class="{ 'pointer-events-none blur-[3px] select-none': !isAuthenticated }"
    >
      <h4 class="text-center">
        Déjà roulé une de ces motos ?<br />
        Faites le savoir à la communauté !
      </h4>
      <div class="flex flex-col gap-4">
        <USelect
          v-model="draft.motorcycleId"
          size="lg"
          class="w-50"
          :items="options"
          :placeholder="placeholder"
        />
        <UTextarea
          v-model="draft.content"
          size="xl"
          placeholder="Un retour d'expérience, un conseil d'entretien ou encore une question"
        />
      </div>
      <UButton
        class="m-1 self-end rounded-4xl text-xs"
        size="xl"
        :loading="isPosting"
        :disabled="!draft.content"
        @click="emit('submit')"
        >Poster</UButton
      >
    </div>
    <div
      v-else
      class="flex h-fit min-h-100 flex-col justify-center gap-8 p-8 max-lg:min-h-auto! max-lg:p-4!"
      :class="{ 'pointer-events-none blur-[3px] select-none': !isAuthenticated }"
    >
      <h4 class="text-center">Merci pour votre contribution !</h4>
      <p class="text-center">
        Votre commentaire a été posté avec succès. Il apparaîtra dans la
        section des commentaires correspondante.
      </p>
    </div>
  </div>
</template>
