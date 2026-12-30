<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import CardMoto from '~/components/admin/CardMoto.vue'
import BrandForm from '~/components/admin/BrandForm.vue'
import type { IMotorcycle } from '~/types/motorcycles'
import { getPaginationRowModel } from '@tanstack/vue-table'
import type { ColumnDef } from '@tanstack/vue-table'
import type { TableRow } from '@nuxt/ui'

const toast = useToast()

// The table only displays a flattened subset of a motorcycle; CardMoto
// refetches the full record by _id when editing.
interface MotoRow {
  _id: string
  brand: string
  name: string
  year: string | number
  is_public?: boolean
  withAllField?: boolean
}

definePageMeta({
  layout: 'admin',
  middleware: 'auth'
})

useSeoMeta({ title: 'Gestion des motos', robots: 'noindex, nofollow' })
const table = useTemplateRef('table')
const UBadge = resolveComponent('UBadge')
const apiBase = useRuntimeConfig().public.apiBase
// Variant names describe the icon color: the white icon for dark mode.
const colorMode = useColorMode()
const motorcycleIcon = computed(() =>
  colorMode.value === 'dark'
    ? '/svg/motorcycleIcon_light.svg'
    : '/svg/motorcycleIcon_dark.svg'
)
const motos = ref<MotoRow[]>([])
const selectedMoto = ref<MotoRow | null>(null)
const search = ref<string>('')
const panelOpen = ref<boolean>(false)
const refreshing = ref<boolean>(false)
const UButton = resolveComponent('UButton')

function sortableHeader(label: string): ColumnDef<MotoRow>['header'] {
  return ({ column }) =>
    h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      label,
      icon:
        column.getIsSorted() === 'asc'
          ? 'i-lucide-arrow-up-narrow-wide'
          : column.getIsSorted() === 'desc'
            ? 'i-lucide-arrow-down-wide-narrow'
            : 'i-lucide-arrow-up-down',
      class: '-mx-2.5',
      onClick: () => column.toggleSorting(column.getIsSorted() === 'asc')
    })
}

const statusBadge = (value: boolean | undefined, yes: string, no: string) =>
  h(UBadge, { variant: 'subtle', color: value ? 'success' : 'neutral' }, () => (value ? yes : no))

const columns: ColumnDef<MotoRow>[] = [
  { accessorKey: 'brand', header: sortableHeader('Marque') },
  { accessorKey: 'name', header: sortableHeader('Modèle') },
  { accessorKey: 'year', header: sortableHeader('Année') },
  {
    accessorKey: 'withAllField',
    header: sortableHeader('Fiche'),
    cell: ({ row }) => statusBadge(row.original.withAllField, 'Complète', 'Incomplète')
  },
  {
    accessorKey: 'is_public',
    header: sortableHeader('Publiée'),
    cell: ({ row }) => statusBadge(row.original.is_public, 'Publiée', 'Brouillon')
  }
]

async function fetchData() {
  try {
    const data = await $fetch<{ motorcycles: IMotorcycle[] }>(
      `${apiBase}motorcycles`,
      {
        credentials: 'include',
        params: {
          project: 'name,year,is_public,withAllField,brand',
          limit: 10000
        }
      }
    )
    if (data?.motorcycles) {
      motos.value = data.motorcycles.map((moto) => ({
        _id: moto._id,
        brand: moto.brand?.name || '',
        name: moto.name || '',
        year: moto.year || '',
        is_public: moto.is_public,
        withAllField: moto.withAllField
      }))
    }
  } catch (err) {
    console.error('Erreur fetch motos:', err)
    toast.add({
      title: 'Erreur',
      description: 'La liste des motos n’a pas pu être chargée.',
      color: 'error'
    })
  }
}

function openPanel() {
  selectedMoto.value = null
  panelOpen.value = true
}

function closePanel() {
  panelOpen.value = false
  selectedMoto.value = null
  activeTab.value = 'moto'
}

const activeTab = ref<'moto' | 'brand'>('moto')
const tabs = [
  { label: 'Moto', value: 'moto', icon: 'i-lucide-bike', slot: 'moto' as const },
  { label: 'Marque', value: 'brand', icon: 'i-lucide-tag', slot: 'brand' as const }
]
// Remounts the moto form so it reloads the brand list after a new brand.
const brandsVersion = ref(0)
const newBrand = ref('')

function onBrandCreated(name: string) {
  newBrand.value = name
  brandsVersion.value++
  activeTab.value = 'moto'
}

async function refreshAll() {
  refreshing.value = true
  await fetchData()
  refreshing.value = false
}

function onRowClick(_e: Event, row: TableRow<MotoRow>) {
  const moto = row.original

  if (!moto) return
  selectedMoto.value = moto
  panelOpen.value = true
}

type StatusFilter = 'all' | 'draft' | 'public' | 'incomplete'
const statusFilter = ref<StatusFilter>('all')
const statusItems: { label: string; value: StatusFilter }[] = [
  { label: 'Toutes', value: 'all' },
  { label: 'Brouillons', value: 'draft' },
  { label: 'Publiées', value: 'public' },
  { label: 'Fiches incomplètes', value: 'incomplete' }
]

const listMotosearch = computed(() => {
  const query = search.value.toLowerCase()
  return motos.value.filter((moto) => {
    if (statusFilter.value === 'draft' && moto.is_public) return false
    if (statusFilter.value === 'public' && !moto.is_public) return false
    if (statusFilter.value === 'incomplete' && moto.withAllField) return false
    return (
      !query ||
      moto.name.toLowerCase().includes(query) ||
      moto.brand.toLowerCase().includes(query)
    )
  })
})

// Back to page 1 when the list shrinks under the current page.
watch([search, statusFilter], () => table.value?.tableApi?.setPageIndex(0))

const pagination = ref({
  pageIndex: 0,
  pageSize: 10
})

const items = ref([10, 20, 50, 100])

onMounted(() => {
  fetchData()
})

watch(
  () => pagination.value.pageSize,
  (newSize) => {
    table.value?.tableApi?.setPageSize(newSize)
  }
)
</script>

<template>
  <div>
    <main>
      <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 lg:p-6">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          size="md"
          variant="outline"
          placeholder="Rechercher une moto..."
          class="w-full sm:max-w-xs"
        />
        <div class="flex gap-3">
          <USelect v-model="statusFilter" :items="statusItems" class="w-48" />
          <UButton
            size="md"
            color="primary"
            icon="i-lucide-plus"
            class="shrink-0"
            @click="openPanel"
          >
            Ajouter
          </UButton>
        </div>
      </div>

      <h3 class="ml-4">Liste des motos</h3>
      <div class="flex items-start justify-between max-lg:flex-col">
        <div class="flex-1 p-4">
          <UTable
            ref="table"
            v-model:pagination="pagination"
            sticky
            :data="listMotosearch"
            :columns="columns"
            :pagination-options="{
              getPaginationRowModel: getPaginationRowModel()
            }"
            :ui="{
              tr: 'cursor-pointer hover:bg-(--ui-bg-elevated)'
            }"
            @select="onRowClick"
          >
            <template #empty>
              <div
                class="flex flex-col items-center justify-center gap-2 py-10 text-gray-400"
              >
                <img :src="motorcycleIcon" width="46" height="25" alt="" />

                <p>Aucune moto trouvée</p>
              </div>
            </template>
          </UTable>

          <div class="flex justify-end p-4 px-4">
            <USelect v-model="pagination.pageSize" :items="items" />
          </div>

          <div class="flex justify-end border-t border-default px-4 pt-4">
            <UPagination
              :page="
                (table?.tableApi?.getState().pagination.pageIndex || 0) + 1
              "
              :items-per-page="table?.tableApi?.getState().pagination.pageSize"
              :total="table?.tableApi?.getFilteredRowModel().rows.length"
              @update:page="(p) => table?.tableApi?.setPageIndex(p - 1)"
            />
          </div>
        </div>
        <div
          v-if="panelOpen"
          class="sticky top-20 m-8 max-h-[calc(100vh-6rem)] w-[460px] shrink-0 overflow-y-auto rounded-xl border border-solid border-(--border-gray) p-4 max-lg:static! max-lg:m-4! max-lg:max-h-none! max-lg:w-auto!"
        >
          <header
            class="mb-4 flex items-center gap-2 border-b border-solid border-(--border-gray) pb-3"
          >
            <UIcon
              :name="selectedMoto ? 'i-lucide-pencil' : 'i-lucide-plus-circle'"
              class="size-5 text-primary"
            />
            <h4 class="flex-1">
              {{ selectedMoto ? `Modifier · ${selectedMoto.name}` : 'Ajouter' }}
            </h4>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              aria-label="Fermer le panneau"
              @click="closePanel"
            />
          </header>
          <CardMoto
            v-if="selectedMoto"
            :key="selectedMoto._id"
            mode="edit"
            :moto="selectedMoto"
            :on-close-panel="closePanel"
            :on-refresh="refreshAll"
          />
          <UTabs
            v-else
            v-model="activeTab"
            :items="tabs"
            :unmount-on-hide="false"
            class="w-full"
          >
            <template #moto>
              <CardMoto
                :key="`create-${brandsVersion}`"
                mode="create"
                :initial-brand="newBrand"
                :on-close-panel="closePanel"
                :on-refresh="refreshAll"
              />
            </template>
            <template #brand>
              <BrandForm @created="onBrandCreated" />
            </template>
          </UTabs>
        </div>
      </div>
    </main>
  </div>
</template>
