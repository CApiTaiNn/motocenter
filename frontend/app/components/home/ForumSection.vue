<script setup lang="ts">
import type { IPost } from '~/types/post'
import { POST_CATEGORY_META } from '~/utils/postCategory'

// Direction owned by the parent — defaults to non-reversed.
withDefaults(defineProps<{ reverse?: boolean }>(), { reverse: false })

const { apiBase } = useRuntimeConfig().public

// Loaded during SSR so the home page links to real threads.
const { data: posts } = await useAsyncData(
  'home-latest-posts',
  async () => {
    const res = await $fetch<{ posts: IPost[] }>(`${apiBase}posts`, {
      params: {
        deep: true,
        project: 'title,category,user,brand,createdAt,views',
        sort: JSON.stringify({ createdAt: -1 }),
        limit: 3
      }
    })
    return res.posts
  },
  { default: () => [] }
)

// Fixed time zone so the server and the browser print the same day.
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris'
  })
</script>

<template>
  <div class="flex items-start gap-12 max-lg:flex-col!" :class="reverse ? 'flex-row-reverse' : 'flex-row'">
    <div class="flex flex-1 flex-col gap-6">
      <div class="flex flex-col gap-3">
        <h2>Dernières discussions du forum</h2>
        <p class="max-lg:text-sm!">Entretien, pannes, conseils d'achat.</p>
      </div>

      <UButton size="xl" color="primary" to="/forum" class="self-start text-white">
        Voir le forum
      </UButton>
    </div>

    <ul
      v-if="posts.length"
      class="flex w-full flex-1 flex-col divide-y divide-(--border-gray) rounded-lg border border-(--border-gray) bg-(--background)"
    >
      <li v-for="post in posts" :key="post._id">
        <NuxtLink
          :to="`/forum/${post._id}`"
          class="flex flex-col gap-1 p-5 hover:bg-(--background-secondary) max-lg:p-4!"
        >
          <span class="text-sm font-semibold text-(--ui-primary)">
            {{ POST_CATEGORY_META[post.category]?.label ?? post.category }}
            <template v-if="post.brand?.name"> · {{ post.brand.name }}</template>
          </span>
          <span class="font-semibold">{{ post.title }}</span>
          <span class="text-sm text-(--label-text)">
            <template v-if="post.user?.pseudo">{{ post.user.pseudo }} · </template>
            {{ formatDate(post.createdAt) }} · {{ post.views ?? 0 }}
            {{ (post.views ?? 0) > 1 ? 'vues' : 'vue' }}
          </span>
        </NuxtLink>
      </li>
    </ul>
    <p v-else class="flex-1 text-(--label-text)">Aucune discussion pour le moment.</p>
  </div>
</template>
