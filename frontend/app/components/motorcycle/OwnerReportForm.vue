<script setup lang="ts">
import * as v from 'valibot'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { IOwnerFigures } from '~/types/ownerReport'
import { useAuth } from '~/composables/useAuth'
import { useConnexionModal } from '~/composables/useConnexionModal'

const MAX_TEXT_LENGTH = 500

const apiBase = useRuntimeConfig().public.apiBase
const route = useRoute()
const toast = useToast()
const { isAuthenticated } = useAuth()
const connexionModal = useConnexionModal()
const { options, isLoading, load } = useMotorcycleOptions()

const isUnlisted = ref(false)
const isSending = ref(false)
const isSent = ref(false)
const isUpdate = ref(false) // Un retour existe déjà pour cette moto
const loadFailed = ref(false)

const emptyFigures = () => ({
  consumption: undefined as number | undefined,
  mileage: undefined as number | undefined,
  maintenanceCost: undefined as number | undefined,
  pros: '',
  cons: ''
})
const state = reactive({
  motorcycle: undefined as string | undefined,
  requestedModel: '',
  ...emptyFigures()
})

// Un champ numérique vidé vaut null (ou NaN selon le navigateur)
const optionalNumber = (min: number, max: number, message: string) =>
  v.pipe(
    v.unknown(),
    v.transform((value) =>
      typeof value === 'number' && Number.isFinite(value) ? value : undefined
    ),
    v.optional(
      v.pipe(v.number(), v.minValue(min, message), v.maxValue(max, message))
    )
  )
const text = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(MAX_TEXT_LENGTH, `${MAX_TEXT_LENGTH} caractères maximum`)
)

const schema = computed(() =>
  v.pipe(
    v.object({
      motorcycle: isUnlisted.value
        ? v.optional(v.string())
        : v.string('Choisissez votre moto'),
      requestedModel: isUnlisted.value
        ? v.pipe(
            v.string(),
            v.trim(),
            v.nonEmpty('Indiquez la marque et le modèle'),
            v.maxLength(80, '80 caractères maximum')
          )
        : v.string(),
      consumption: optionalNumber(1, 25, 'Entre 1 et 25 L/100 km'),
      mileage: optionalNumber(0, 500000, 'Entre 0 et 500 000 km'),
      maintenanceCost: optionalNumber(0, 10000, 'Entre 0 et 10 000 €'),
      pros: text,
      cons: text
    }),
    v.forward(
      v.check(
        (data) =>
          data.consumption !== undefined ||
          data.maintenanceCost !== undefined ||
          !!data.pros ||
          !!data.cons,
        'Renseignez au moins une donnée ou un avis'
      ),
      ['consumption']
    )
  )
)
type FormOutput = v.InferOutput<typeof schema.value>

// Préremplit le retour déjà envoyé, pour le corriger au lieu de le retaper
async function loadMine() {
  isUpdate.value = false
  const motorcycle = state.motorcycle
  if (!motorcycle || isUnlisted.value || !isAuthenticated.value) return
  try {
    const { report } = await $fetch<{ report: IOwnerFigures | null }>(
      `${apiBase}owner-reports/mine/${motorcycle}`,
      { credentials: 'include' }
    )
    // La moto a pu changer pendant la requête
    if (!report || state.motorcycle !== motorcycle) return
    isUpdate.value = true
    // Ne pas écraser ce qui vient d'être saisi (connexion en cours de route)
    const isBlank = Object.entries(emptyFigures()).every(
      ([key]) => !state[key as keyof IOwnerFigures]
    )
    if (isBlank) {
      Object.assign(state, {
        consumption: report.consumption,
        mileage: report.mileage,
        maintenanceCost: report.maintenanceCost,
        pros: report.pros ?? '',
        cons: report.cons ?? ''
      })
    }
  } catch (error) {
    console.error('Retour existant indisponible:', error)
  }
}

watch(
  () => state.motorcycle,
  (_, previous) => {
    // Les données d'une moto ne valent pas pour une autre
    if (previous && isUpdate.value) Object.assign(state, emptyFigures())
    loadMine()
  }
)
watch(isAuthenticated, loadMine)

async function onSubmit(event: FormSubmitEvent<FormOutput>) {
  if (!isAuthenticated.value) {
    connexionModal.open()
    return
  }
  const { motorcycle, requestedModel, pros, cons, ...figures } = event.data
  isSending.value = true
  try {
    await $fetch(`${apiBase}owner-reports`, {
      method: 'POST',
      credentials: 'include',
      body: {
        ...(isUnlisted.value ? { requestedModel } : { motorcycle }),
        ...figures,
        pros: pros || undefined,
        cons: cons || undefined
      }
    })
    isSent.value = true
  } catch (error) {
    console.error('Erreur envoi du retour:', error)
    const status = (error as { statusCode?: number }).statusCode
    toast.add({
      title: "Votre retour n'a pas été envoyé",
      description:
        status === 401
          ? 'Votre session a expiré : reconnectez-vous puis réessayez.'
          : status === 429
            ? 'Trop d’envois à la suite. Réessayez dans quelques minutes.'
            : 'Vérifiez votre connexion puis réessayez.',
      color: 'error'
    })
  } finally {
    isSending.value = false
  }
}

function startAgain() {
  Object.assign(state, {
    motorcycle: undefined,
    requestedModel: '',
    ...emptyFigures()
  })
  isUnlisted.value = false
  isUpdate.value = false
  isSent.value = false
}

async function loadOptions() {
  loadFailed.value = false
  try {
    await load()
    const wanted = route.query.moto
    if (options.value.some((o) => o.value === wanted)) {
      state.motorcycle = wanted as string
    }
  } catch (error) {
    console.error('Liste des motos indisponible:', error)
    loadFailed.value = true
  }
}

onMounted(loadOptions)
</script>

<template>
  <UCard class="mx-auto w-full max-w-2xl">
    <div v-if="isSent" class="flex flex-col items-center gap-4 py-8 text-center">
      <UIcon name="i-lucide-circle-check" class="size-12 text-(--ui-success)" />
      <h2 class="text-2xl!">Merci pour votre retour !</h2>
      <p class="max-w-md">
        Il sera publié après une rapide vérification par notre équipe.
      </p>
      <UButton
        label="Ajouter une autre moto"
        color="neutral"
        variant="outline"
        size="lg"
        class="cursor-pointer"
        @click="startAgain"
      />
    </div>

    <UForm
      v-else
      :schema="schema"
      :state="state"
      class="flex flex-col gap-6"
      @submit="onSubmit"
    >
      <div class="flex flex-col gap-3">
        <UFormField
          v-if="!isUnlisted"
          name="motorcycle"
          label="Votre moto"
          required
        >
          <USelectMenu
            v-model="state.motorcycle"
            value-key="value"
            :items="options"
            :loading="isLoading"
            :search-input="{ placeholder: 'Rechercher un modèle...' }"
            aria-label="Votre moto"
            placeholder="Choisissez votre moto"
            size="xl"
            class="w-full"
          >
            <template #empty>Aucune moto trouvée</template>
          </USelectMenu>
        </UFormField>
        <UFormField
          v-else
          name="requestedModel"
          label="Marque, modèle et année"
          required
        >
          <UInput
            v-model="state.requestedModel"
            placeholder="Ex. : Voge 525 DSX 2023"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UCheckbox v-model="isUnlisted" label="Ma moto n'est pas dans la liste" />
        <UAlert
          v-if="loadFailed && !isUnlisted"
          color="error"
          variant="subtle"
          title="La liste des motos n'a pas pu être chargée."
          :actions="[{ label: 'Réessayer', color: 'neutral', onClick: loadOptions }]"
        />
        <UAlert
          v-if="isUpdate"
          color="info"
          variant="subtle"
          icon="i-lucide-info"
          title="Vous avez déjà envoyé un retour sur cette moto."
          description="Ce nouvel envoi le remplacera et sera vérifié à nouveau."
        />
      </div>

      <div class="grid gap-4 md:grid-cols-3">
        <UFormField name="consumption" label="Conso réelle" hint="L/100 km">
          <UInput
            v-model.number="state.consumption"
            type="number"
            inputmode="decimal"
            step="any"
            placeholder="4,8"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UFormField name="mileage" label="Kilométrage" hint="km">
          <UInput
            v-model.number="state.mileage"
            type="number"
            inputmode="numeric"
            step="any"
            placeholder="12000"
            size="xl"
            class="w-full"
          />
        </UFormField>
        <UFormField name="maintenanceCost" label="Entretien" hint="€ par an">
          <UInput
            v-model.number="state.maintenanceCost"
            type="number"
            inputmode="numeric"
            step="any"
            placeholder="350"
            size="xl"
            class="w-full"
          />
        </UFormField>
      </div>

      <UFormField name="pros" label="Points forts">
        <UTextarea
          v-model="state.pros"
          :maxlength="MAX_TEXT_LENGTH"
          placeholder="Ce que vous aimez au quotidien"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField name="cons" label="Points faibles">
        <UTextarea
          v-model="state.cons"
          :maxlength="MAX_TEXT_LENGTH"
          placeholder="Ce qu'il vaut mieux savoir avant d'acheter"
          size="xl"
          class="w-full"
        />
      </UFormField>

      <div class="flex flex-col items-center gap-3">
        <UButton
          type="submit"
          :label="isAuthenticated ? 'Envoyer mon retour' : 'Se connecter et envoyer'"
          size="xl"
          :loading="isSending"
          class="cursor-pointer rounded-full px-8 text-white!"
        />
        <p class="text-center text-xs! text-(--label-text)">
          Vos avis s'affichent avec votre pseudo, après vérification.
        </p>
      </div>
    </UForm>
  </UCard>
</template>
