<script setup lang="ts">
import * as v from 'valibot'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { IBrand } from '~/types/brand'

const emit = defineEmits<{ created: [name: string] }>()

const apiBase = useRuntimeConfig().public.apiBase
const toast = useToast()
const { uploadImage } = useUpload()

const schema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(2, 'Le nom doit contenir au moins 2 caractères')),
  icon: v.pipe(v.string(), v.minLength(1, 'Le logo est requis'), v.url('URL invalide'))
})
type Schema = v.InferOutput<typeof schema>

const state = reactive<Schema>({ name: '', icon: '' })
const brands = ref<IBrand[]>([])
const uploading = ref(false)
const saving = ref(false)

async function fetchBrands() {
  try {
    const data = await $fetch<{ brands: IBrand[] }>(`${apiBase}brands`, {
      params: { project: 'name,icon' }
    })
    brands.value = [...data.brands].sort((a, b) => a.name.localeCompare(b.name))
  } catch {
    brands.value = []
  }
}

async function onLogoChange(file: File | null | undefined) {
  if (!file) return
  uploading.value = true
  try {
    state.icon = await uploadImage(file)
  } catch {
    toast.add({ title: 'Erreur', description: "Le logo n'a pas pu être envoyé.", color: 'error' })
  } finally {
    uploading.value = false
  }
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  saving.value = true
  try {
    // The API answers 200 instead of 201 when the brand already exists.
    const res = await $fetch.raw(`${apiBase}brands`, {
      method: 'POST',
      credentials: 'include',
      body: event.data
    })
    if (res.status === 200) {
      toast.add({ title: 'Déjà existante', description: `La marque ${event.data.name} existe déjà.`, color: 'warning' })
      return
    }
    toast.add({ title: 'Succès', description: `La marque ${event.data.name} a été ajoutée.`, color: 'success' })
    emit('created', event.data.name)
    state.name = ''
    state.icon = ''
    await fetchBrands()
  } catch {
    toast.add({ title: 'Erreur', description: "La marque n'a pas pu être ajoutée.", color: 'error' })
  } finally {
    saving.value = false
  }
}

onMounted(fetchBrands)
</script>

<template>
  <div class="flex flex-col gap-6">
    <UForm :schema="schema" :state="state" class="space-y-4" @submit="onSubmit">
      <UFormField label="Nom" name="name" required>
        <UInput v-model="state.name" placeholder="Ex. : Triumph" class="w-full" />
      </UFormField>

      <UFormField label="Logo" name="icon" required>
        <UFileUpload
          icon="i-lucide-image"
          label="Glisser le logo ici"
          description="PNG, JPG, WEBP"
          accept="image/png,image/jpeg,image/webp"
          :disabled="uploading"
          @update:model-value="onLogoChange"
        />
        <UInput
          v-model="state.icon"
          placeholder="ou coller l'URL du logo"
          icon="i-lucide-link"
          class="mt-2 w-full"
        />
        <img
          v-if="state.icon"
          :src="state.icon"
          alt="Aperçu du logo"
          class="mt-2 h-16 rounded-sm object-contain"
        />
      </UFormField>

      <UButton type="submit" color="primary" :loading="saving || uploading">
        Ajouter la marque
      </UButton>
    </UForm>

    <div>
      <h4 class="mb-2">Marques existantes ({{ brands.length }})</h4>
      <ul class="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <li
          v-for="brand in brands"
          :key="brand._id"
          class="flex items-center gap-2 rounded-lg border border-(--border-gray) px-2 py-1.5 text-sm"
        >
          <img :src="brand.icon" alt="" class="size-6 shrink-0 object-contain" loading="lazy" />
          <span class="truncate">{{ brand.name }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
