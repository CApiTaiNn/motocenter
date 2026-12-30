<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import { getPaginationRowModel, type ColumnDef } from '@tanstack/vue-table'
import type { TableRow } from '@nuxt/ui'
import type { IUser } from '~/types/users'

definePageMeta({
  layout: 'admin',
  middleware: 'auth'
})

useSeoMeta({ title: 'Utilisateurs', robots: 'noindex, nofollow' })

type AdminUser = Omit<IUser, 'password' | 'idMoto'> & { provider?: string }

const apiBase = useRuntimeConfig().public.apiBase
const toast = useToast()
const UButton = resolveComponent('UButton')
const UBadge = resolveComponent('UBadge')
const UAvatar = resolveComponent('UAvatar')
const table = useTemplateRef('table')

const users = ref<AdminUser[]>([])
const loading = ref(true)
const search = ref('')
const selected = ref<AdminUser | null>(null)
const confirmOpen = ref(false)
const deleting = ref(false)

type RoleFilter = 'all' | 'admin' | 'unverified' | 'google'
const roleFilter = ref<RoleFilter>('all')
const roleItems: { label: string; value: RoleFilter }[] = [
  { label: 'Tous', value: 'all' },
  { label: 'Admins', value: 'admin' },
  { label: 'E-mail non vérifié', value: 'unverified' },
  { label: 'Compte Google', value: 'google' }
]

const USER_TYPES: Record<string, string> = {
  beginner: 'Débutant',
  confirmed: 'Confirmé',
  expert: 'Expert',
  other: 'Autre'
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' })
const formatDate = (value?: Date | string) => (value ? dateFormat.format(new Date(value)) : '—')

function sortableHeader(label: string): ColumnDef<AdminUser>['header'] {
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

const columns: ColumnDef<AdminUser>[] = [
  {
    accessorKey: 'pseudo',
    header: sortableHeader('Pseudo'),
    cell: ({ row }) =>
      h('div', { class: 'flex items-center gap-2' }, [
        h(UAvatar, { src: row.original.image || undefined, alt: row.original.pseudo, size: 'sm' }),
        h('span', { class: 'font-medium' }, row.original.pseudo)
      ])
  },
  {
    id: 'name',
    accessorFn: (u) => `${u.firstname} ${u.lastname}`,
    header: sortableHeader('Nom')
  },
  { accessorKey: 'email', header: sortableHeader('E-mail') },
  {
    accessorKey: 'createdAt',
    header: sortableHeader('Inscription'),
    sortingFn: 'datetime',
    cell: ({ row }) => formatDate(row.original.createdAt)
  },
  {
    id: 'status',
    header: 'Statut',
    cell: ({ row }) => {
      const u = row.original
      const badges = []
      if (u.isAdmin) badges.push(h(UBadge, { color: 'primary', variant: 'subtle' }, () => 'Admin'))
      if (u.provider === 'google') badges.push(h(UBadge, { color: 'info', variant: 'subtle' }, () => 'Google'))
      if (!u.emailVerified) badges.push(h(UBadge, { color: 'warning', variant: 'subtle' }, () => 'Non vérifié'))
      return h('div', { class: 'flex flex-wrap gap-1' }, badges)
    }
  }
]

async function fetchUsers() {
  loading.value = true
  try {
    const data = await $fetch<{ users: AdminUser[] }>(`${apiBase}users`, {
      credentials: 'include',
      params: {
        project:
          'pseudo,email,firstname,lastname,createdAt,isAdmin,emailVerified,provider,image,userType,ridingStartYear',
        sort: JSON.stringify({ createdAt: -1 }),
        limit: 10000
      }
    })
    // System accounts (deleted-user placeholder, official author) aren't people.
    users.value = data.users.filter((u) => !u.email.endsWith('@perforum.invalid'))
  } catch {
    toast.add({ title: 'Erreur', description: "Les utilisateurs n'ont pas pu être chargés.", color: 'error' })
  } finally {
    loading.value = false
  }
}

const filteredUsers = computed(() => {
  const query = search.value.toLowerCase()
  return users.value.filter((u) => {
    if (roleFilter.value === 'admin' && !u.isAdmin) return false
    if (roleFilter.value === 'unverified' && u.emailVerified) return false
    if (roleFilter.value === 'google' && u.provider !== 'google') return false
    return (
      !query ||
      [u.pseudo, u.email, u.firstname, u.lastname].some((f) => f?.toLowerCase().includes(query))
    )
  })
})

const pagination = ref({ pageIndex: 0, pageSize: 20 })
watch([search, roleFilter], () => table.value?.tableApi?.setPageIndex(0))

function onRowClick(_e: Event, row: TableRow<AdminUser>) {
  selected.value = row.original
}

async function deleteSelected() {
  if (!selected.value) return
  deleting.value = true
  try {
    await $fetch(`${apiBase}users/${selected.value._id}`, {
      method: 'DELETE',
      credentials: 'include'
    })
    toast.add({
      title: 'Compte supprimé',
      description: `Le compte de ${selected.value.pseudo} a été supprimé.`,
      color: 'success'
    })
    users.value = users.value.filter((u) => u._id !== selected.value?._id)
    selected.value = null
    confirmOpen.value = false
  } catch (error) {
    const protectedAccount =
      (error as { data?: { code?: string } })?.data?.code === 'PROTECTED_ACCOUNT'
    toast.add({
      title: 'Erreur',
      description: protectedAccount
        ? 'Ce compte est protégé : on ne peut pas supprimer un admin.'
        : "Le compte n'a pas pu être supprimé.",
      color: 'error'
    })
  } finally {
    deleting.value = false
  }
}

onMounted(fetchUsers)
</script>

<template>
  <main>
    <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between lg:p-6">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="Pseudo, nom ou e-mail..."
        class="w-full sm:max-w-xs"
      />
      <USelect v-model="roleFilter" :items="roleItems" class="w-48" />
    </div>

    <h3 class="ml-4">
      Utilisateurs
      <span class="text-base font-normal text-(--label-text)">({{ filteredUsers.length }})</span>
    </h3>

    <div class="flex items-start justify-between max-lg:flex-col">
      <div class="min-w-0 flex-1 p-4">
        <UTable
          ref="table"
          v-model:pagination="pagination"
          sticky
          :loading="loading"
          :data="filteredUsers"
          :columns="columns"
          :pagination-options="{ getPaginationRowModel: getPaginationRowModel() }"
          :ui="{ tr: 'cursor-pointer hover:bg-(--ui-bg-elevated)' }"
          @select="onRowClick"
        >
          <template #empty>
            <div class="flex flex-col items-center gap-2 py-10 text-(--label-text)">
              <UIcon name="i-lucide-users" class="size-10" />
              <p>Aucun utilisateur trouvé</p>
            </div>
          </template>
        </UTable>

        <div class="flex justify-end border-t border-default px-4 pt-4">
          <UPagination
            :page="(table?.tableApi?.getState().pagination.pageIndex || 0) + 1"
            :items-per-page="table?.tableApi?.getState().pagination.pageSize"
            :total="table?.tableApi?.getFilteredRowModel().rows.length"
            @update:page="(p) => table?.tableApi?.setPageIndex(p - 1)"
          />
        </div>
      </div>

      <aside
        v-if="selected"
        class="sticky top-20 m-8 w-[360px] shrink-0 rounded-xl border border-solid border-(--border-gray) p-4 max-lg:static! max-lg:m-4! max-lg:w-auto!"
      >
        <header class="mb-4 flex items-center gap-3 border-b border-solid border-(--border-gray) pb-3">
          <UAvatar :src="selected.image || undefined" :alt="selected.pseudo" size="lg" />
          <div class="min-w-0 flex-1">
            <h4 class="truncate">{{ selected.pseudo }}</h4>
            <p class="truncate text-sm text-(--label-text)">{{ selected.email }}</p>
          </div>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            aria-label="Fermer le détail"
            @click="selected = null"
          />
        </header>

        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt class="text-(--label-text)">Nom</dt>
          <dd>{{ selected.firstname }} {{ selected.lastname }}</dd>
          <dt class="text-(--label-text)">Inscription</dt>
          <dd>{{ formatDate(selected.createdAt) }}</dd>
          <dt class="text-(--label-text)">Niveau</dt>
          <dd>{{ (selected.userType && USER_TYPES[selected.userType]) || '—' }}</dd>
          <dt class="text-(--label-text)">Roule depuis</dt>
          <dd>{{ selected.ridingStartYear ?? '—' }}</dd>
          <dt class="text-(--label-text)">Connexion</dt>
          <dd>{{ selected.provider === 'google' ? 'Google' : 'E-mail et mot de passe' }}</dd>
          <dt class="text-(--label-text)">E-mail vérifié</dt>
          <dd>{{ selected.emailVerified ? 'Oui' : 'Non' }}</dd>
          <dt class="text-(--label-text)">Rôle</dt>
          <dd>{{ selected.isAdmin ? 'Administrateur' : 'Utilisateur' }}</dd>
        </dl>

        <UButton
          v-if="!selected.isAdmin"
          class="mt-6"
          color="error"
          variant="soft"
          icon="i-lucide-trash-2"
          block
          @click="confirmOpen = true"
        >
          Supprimer le compte
        </UButton>
      </aside>
    </div>

    <UModal v-model:open="confirmOpen" title="Supprimer ce compte ?">
      <template #body>
        <p>
          Le compte de <strong>{{ selected?.pseudo }}</strong> sera supprimé définitivement.
          Ses posts, messages et balades restent visibles sous le nom « compte-supprimé ».
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton color="neutral" variant="ghost" @click="confirmOpen = false">Annuler</UButton>
          <UButton color="error" :loading="deleting" @click="deleteSelected">Supprimer</UButton>
        </div>
      </template>
    </UModal>
  </main>
</template>
