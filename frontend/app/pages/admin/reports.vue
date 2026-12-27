<script setup lang="ts">
import type { IOwnerReport, ReportStatus } from '~/types/ownerReport'

definePageMeta({
  layout: 'admin',
  middleware: 'auth'
})
useSeoMeta({ title: 'Retours des propriétaires', robots: 'noindex, nofollow' })

const PAGE_SIZE = 20

const apiBase = useRuntimeConfig().public.apiBase
const toast = useToast()
const { options, load: loadOptions } = useMotorcycleOptions()

const tabs: { label: string; value: ReportStatus }[] = [
  { label: 'À valider', value: 'pending' },
  { label: 'Publiés', value: 'approved' },
  { label: 'Refusés', value: 'rejected' }
]
const status = ref<ReportStatus>('pending')
const reports = ref<IOwnerReport[]>([])
const hasMore = ref(false)
const isLoading = ref(false)
const loadFailed = ref(false)
const savingId = ref<string | null>(null)
// Moto choisie pour chaque retour dont le modèle n'est pas sur le site
const linked = reactive<Record<string, string | undefined>>({})

async function fetchReports(append = false) {
  const wanted = status.value
  isLoading.value = true
  loadFailed.value = false
  if (!append) reports.value = []
  try {
    const data = await $fetch<{ reports: IOwnerReport[] }>(
      `${apiBase}owner-reports`,
      {
        credentials: 'include',
        params: {
          filter: JSON.stringify({ status: wanted }),
          limit: PAGE_SIZE,
          skip: reports.value.length
        }
      }
    )
    // L'onglet a pu changer pendant la requête
    if (status.value !== wanted) return
    reports.value.push(...data.reports)
    hasMore.value = data.reports.length === PAGE_SIZE
  } catch (error) {
    console.error('Erreur chargement des retours:', error)
    if (status.value === wanted) loadFailed.value = true
  } finally {
    if (status.value === wanted) isLoading.value = false
  }
}

async function review(report: IOwnerReport, next: ReportStatus) {
  savingId.value = report._id
  try {
    await $fetch(`${apiBase}owner-reports/${report._id}`, {
      method: 'PATCH',
      credentials: 'include',
      body: {
        status: next,
        ...(linked[report._id] ? { motorcycle: linked[report._id] } : {})
      }
    })
    reports.value = reports.value.filter((r) => r._id !== report._id)
    toast.add({
      title: next === 'approved' ? 'Retour publié' : 'Retour refusé',
      color: 'success'
    })
  } catch (error) {
    console.error('Erreur mise à jour du retour:', error)
    toast.add({
      title: "Le retour n'a pas été mis à jour",
      description:
        (error as { statusCode?: number }).statusCode === 409
          ? 'Cette personne a déjà envoyé un retour sur cette moto.'
          : 'Réessayez dans un instant.',
      color: 'error'
    })
  } finally {
    savingId.value = null
  }
}

const figuresOf = (report: IOwnerReport) =>
  [
    { label: 'Conso', value: report.consumption, unit: 'L/100 km' },
    { label: 'Kilométrage', value: report.mileage, unit: 'km' },
    { label: 'Entretien', value: report.maintenanceCost, unit: '€/an' }
  ].filter((figure) => figure.value !== undefined)

watch(status, () => fetchReports())
onMounted(() => {
  fetchReports()
  loadOptions().catch((error) =>
    console.error('Liste des motos indisponible:', error)
  )
})
</script>

<template>
  <main class="flex flex-col gap-4 p-4 lg:p-6">
    <h3>Retours des propriétaires</h3>
    <UTabs v-model="status" :items="tabs" :content="false" class="w-full max-w-md" />

    <UAlert
      v-if="loadFailed"
      color="error"
      variant="subtle"
      title="Les retours n'ont pas pu être chargés."
      :actions="[{ label: 'Réessayer', color: 'neutral', onClick: () => fetchReports() }]"
    />
    <p v-else-if="!isLoading && !reports.length" class="text-(--label-text)">
      Aucun retour ici pour le moment.
    </p>

    <ul class="flex flex-col gap-4">
      <li v-for="report in reports" :key="report._id">
        <UCard>
          <div class="flex flex-col gap-3">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h4 v-if="report.motorcycle">
                {{ report.motorcycle.brand?.name }} {{ report.motorcycle.name }}
                ({{ report.motorcycle.year }})
              </h4>
              <h4 v-else class="wrap-anywhere">
                {{ report.requestedModel }}
                <UBadge color="warning" variant="subtle" label="Absente du site" />
              </h4>
              <span class="text-sm text-(--label-text)">
                {{ report.user?.pseudo ?? 'Ancien membre' }} ·
                {{ new Date(report.createdAt).toLocaleDateString('fr-FR') }}
              </span>
            </div>

            <div class="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span v-for="figure in figuresOf(report)" :key="figure.label">
                {{ figure.label }} :
                <strong>{{ figure.value?.toLocaleString('fr-FR') }} {{ figure.unit }}</strong>
              </span>
            </div>
            <p v-if="report.pros" class="text-sm! wrap-anywhere whitespace-pre-line">
              <strong>Points forts :</strong> {{ report.pros }}
            </p>
            <p v-if="report.cons" class="text-sm! wrap-anywhere whitespace-pre-line">
              <strong>Points faibles :</strong> {{ report.cons }}
            </p>

            <div class="flex flex-wrap items-center gap-2">
              <USelectMenu
                v-if="!report.motorcycle && status !== 'approved'"
                v-model="linked[report._id]"
                value-key="value"
                :items="options"
                aria-label="Associer à une moto du site"
                placeholder="Associer à une moto du site"
                class="w-full sm:w-72"
              />
              <UButton
                v-if="status !== 'approved'"
                label="Publier"
                icon="i-lucide-check"
                color="success"
                class="cursor-pointer"
                :disabled="!report.motorcycle && !linked[report._id]"
                :loading="savingId === report._id"
                @click="review(report, 'approved')"
              />
              <UButton
                v-if="status !== 'rejected'"
                label="Refuser"
                icon="i-lucide-x"
                color="error"
                variant="outline"
                class="cursor-pointer"
                :loading="savingId === report._id"
                @click="review(report, 'rejected')"
              />
            </div>
          </div>
        </UCard>
      </li>
    </ul>

    <UIcon
      v-if="isLoading"
      name="i-lucide-loader-2"
      class="size-8 animate-spin self-center text-(--ui-primary)"
    />
    <UButton
      v-else-if="hasMore"
      label="Voir plus"
      color="neutral"
      variant="outline"
      class="cursor-pointer self-center"
      @click="fetchReports(true)"
    />
  </main>
</template>
