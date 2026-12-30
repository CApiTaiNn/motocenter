<script setup lang="ts">
import StatsAnalytics from '~/components/admin/StatsAnalytics.vue'

const toast = useToast()

interface Stat {
  title: string
  value: number
  icon: string
  accent: string
}

definePageMeta({
  layout: 'admin',
  middleware: 'auth'
})

useSeoMeta({ title: 'Administration', robots: 'noindex, nofollow' })

const { user } = useAuth()
const apiBase = useRuntimeConfig().public.apiBase
const stats = ref<Stat[]>([])
// Drives the skeleton cards while the four counts load, so they don't pop in.
const loading = ref(true)

async function fetchStats() {
  try {
    // Local midnight, so "today" matches the admin's time zone.
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const summary = await $fetch<{
      users: number
      motorcycles: number
      newUsers: number
      newPosts: number
    }>(`${apiBase}admin/summary`, {
      credentials: 'include',
      params: { since: today.toISOString() }
    })

    stats.value = [
      {
        title: 'Utilisateurs',
        value: summary.users,
        icon: 'i-lucide-users',
        accent: 'var(--ui-color-info-500)'
      },
      {
        title: 'Motos',
        value: summary.motorcycles,
        icon: 'i-lucide-bike',
        accent: 'var(--ui-primary)'
      },
      {
        title: "Nouveaux utilisateurs aujourd'hui",
        value: summary.newUsers,
        icon: 'i-lucide-user-plus',
        accent: 'var(--ui-color-success-600)'
      },
      {
        title: "Posts créés aujourd'hui",
        value: summary.newPosts,
        icon: 'i-lucide-message-square-plus',
        accent: 'var(--ui-color-warning-500)'
      }
    ]
  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques :', error)
    toast.add({
      title: 'Erreur',
      description: 'Les statistiques n’ont pas pu être chargées.',
      color: 'error'
    })
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchStats()
})
</script>

<template>
  <main class="mx-auto my-16 max-w-7xl px-6">
    <h3 class="m-6 text-center">Bienvenue {{ user?.pseudo ?? 'Admin' }}</h3>
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <template v-if="loading">
        <div
          v-for="n in 4"
          :key="n"
          class="relative flex flex-col gap-2 rounded-xl border border-l-4 border-solid border-gray-300 border-l-(--ui-primary) bg-(--background) px-6 py-4"
        >
          <USkeleton class="size-7 rounded-full" />
          <USkeleton class="h-8 w-16" />
          <USkeleton class="h-4 w-40" />
        </div>
      </template>
      <div
        v-for="stat in stats"
        v-else
        :key="stat.title"
        class="relative flex flex-col gap-2 rounded-xl border border-l-4 border-solid border-gray-300 border-l-(--ui-primary) bg-(--background) px-6 py-4"
        :style="{ borderLeftColor: stat.accent }"
      >
        <UIcon :name="stat.icon" class="size-7" :style="{ color: stat.accent }" />
        <StatsAnalytics :title="stat.title" :value="stat.value" />
      </div>
    </div>
  </main>
</template>
