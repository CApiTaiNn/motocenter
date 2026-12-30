<script setup lang="ts">
import Comment from '~/components/forum/Comment.vue'
import { useAuth } from '~/composables/useAuth'
import { useConnexionModal } from '~/composables/useConnexionModal'
import type { IMessage } from '~/types/messages'
import type { IPost } from '~/types/post'
import { POST_CATEGORY_META } from '~/utils/postCategory'

const route = useRoute()
const { apiBase, appName } = useRuntimeConfig().public
const { user } = useAuth()
const { open } = useConnexionModal()
const toast = useToast()

// Fetched during SSR so the post title and body are in the initial HTML
// (crawlable). useRequestFetch forwards the auth cookie on the server pass, so
// favoritedByMe (derived from userFavoritePost) is correct there too.
const request = useRequestFetch()
const { data: post, refresh: refreshPost } = await useAsyncData(
  `post-${route.params.id}`,
  () =>
    request<{ posts: IPost[] }>(`${apiBase}posts`, {
      params: {
        filter: JSON.stringify({ _id: route.params.id }),
        project:
          'image,content,title,category,user,brand,createdAt,views,userFavoritePost',
        deep: true
      }
    }).then((data) => data.posts[0] ?? null)
)

useSeoMeta({
  title: () => post.value?.title ?? 'Forum',
  description: () =>
    post.value?.content?.slice(0, 150) ?? `Discussions de la communauté ${appName}.`
})

const responses = ref<IMessage[]>([])
const newReponseOfPost = ref('')
const isSubmittingComment = ref(false)
const isFavoriting = ref(false)
const isSolidStar = computed(
  () => user.value && post.value?.favoritedByMe === true
)

const getResponsesOfPost = async () => {
  const res = await $fetch<{ messages: IMessage[] }>(
    `${apiBase}posts/${route.params.id}/responses`,
    {
      params: {
        project:
          'like,dislike,user,content,description,createdAt,usersLikeId,usersDislikeId',
        deep: true
      }
    }
  )
  responses.value = res.messages
}

const handleAddComment = async () => {
  if (!user.value) return open()
  if (isSubmittingComment.value) return
  isSubmittingComment.value = true
  try {
    const newMessage = await $fetch.raw(`${apiBase}messages`, {
      method: 'POST',
      credentials: 'include',
      body: {
        content: newReponseOfPost.value,
        reference: route.params.id,
        referenceModel: 'Post'
      }
    })

    if (newMessage.ok) {
      toast.add({
        title: 'Succès',
        description: 'Votre commentaire a été ajouté.',
        color: 'success'
      })
      newReponseOfPost.value = ''
      getResponsesOfPost()
    } else {
      toast.add({
        title: 'Erreur',
        description: "Votre commentaire n'a pas pu être ajouté.",
        color: 'error'
      })
    }
  } catch (error) {
    toast.add({
      title: 'Erreur',
      description: apiErrorMessage(error, "Votre commentaire n'a pas pu être ajouté."),
      color: 'error'
    })
  } finally {
    isSubmittingComment.value = false
  }
}

const handleAddFavorite = async () => {
  if (!user.value) return open()
  if (isFavoriting.value) return
  isFavoriting.value = true
  try {
    const response = await $fetch<{ isAdded: boolean }>(
      `${apiBase}posts/add-favorite`,
      {
        method: 'POST',
        credentials: 'include',
        params: {
          filter: JSON.stringify({ _id: post.value?._id })
        }
      }
    )

    if (response.isAdded === true) {
      toast.add({
        title: 'Succès',
        description: 'Votre post a été ajouté aux favoris.',
        color: 'success'
      })
      await refreshPost()
    } else if (response.isAdded === false) {
      toast.add({
        title: 'Succès',
        description: 'Votre post a été supprimé de vos favoris.',
        color: 'success'
      })
      await refreshPost()
    } else {
      toast.add({
        title: 'Erreur',
        description: "Votre post n'a pas été ajouté aux favoris.",
        color: 'error'
      })
    }
  } catch {
    toast.add({
      title: 'Erreur',
      description: "Votre post n'a pas été ajouté aux favoris.",
      color: 'error'
    })
  } finally {
    isFavoriting.value = false
  }
}

onMounted(async () => {
  // The post is server-rendered; only the responses load client-side.
  try {
    await getResponsesOfPost()
  } catch {
    toast.add({
      title: 'Erreur',
      description: "Les commentaires n'ont pas pu être chargés.",
      color: 'error'
    })
  }
})
</script>

<template>
  <div>
    <div id="post" class="mx-20 my-8 flex flex-row items-start gap-12 max-lg:m-[0.5em]! max-lg:gap-0!">
      <div class="shrink-0">
        <ForumPanel />
      </div>
      <USkeleton v-if="!post" class="size-20 min-w-0 flex-1 rounded-full" />
      <div v-else class="min-w-0 flex-1">
        <UButton
          to="/forum"
          variant="link"
          color="neutral"
          icon="i-lucide-arrow-left"
          class="mb-2 -ml-2 px-2"
        >
          Retour au forum
        </UButton>
        <div class="my-4 flex flex-row items-center gap-3">
          <UAvatar
            :src="post?.user.image"
            size="3xl"
            loading="lazy"
            class="mr-2"
          />
          <h1 class="flex-1 text-2xl font-bold max-lg:text-xl">{{ post?.title }}</h1>
          <ShareButton :title="post?.title" />
          <UButton
            icon="i-lucide-star"
            color="neutral"
            variant="ghost"
            size="xl"
            :aria-label="isSolidStar ? 'Retirer des favoris' : 'Ajouter aux favoris'"
            :loading="isFavoriting"
            class="cursor-pointer"
            :class="isSolidStar ? 'text-(--ui-primary)' : 'text-gray-500'"
            @click="handleAddFavorite"
          />
        </div>
        <div>
          <div class="mt-6 mb-4 flex flex-wrap items-center gap-[0.75rem_1rem]">
            <UBadge size="lg">{{ post?.brand.name }}</UBadge>
            <UBadge size="lg" variant="subtle">{{
              post?.category ? POST_CATEGORY_META[post.category]?.label : ''
            }}</UBadge>
            <span class="text-xl leading-none text-gray-300" aria-hidden="true">·</span>
            <div class="flex items-center gap-1 text-sm text-gray-500">
              <UIcon name="i-lucide-messages-square" class="size-5" />
              <span>{{ responses.length || 0 }} {{ responses.length > 1 ? 'réponses' : 'réponse' }}</span>
            </div>
            <div class="flex items-center gap-1 text-sm text-gray-500">
              <UIcon name="i-lucide-eye" class="size-5" />
              <span>{{ post?.views }} vues</span>
            </div>
            <span class="text-xl leading-none text-gray-300" aria-hidden="true">·</span>
            <span class="text-sm text-gray-500">Par {{ post?.user.pseudo }}, {{ formatTimeAgo(post?.createdAt) }}</span>
          </div>
          <img
            :src="`${post?.image}`"
            :alt="`Image du post ${post?.title} par ${post?.user.pseudo}`"
            :title="`Image du post ${post?.title} par ${post?.user.pseudo}`"
            class="mb-4 w-full md:w-5/6 lg:w-3/4"
          />
        </div>
        <p class="mb-4 whitespace-pre-line">{{ post?.content }}</p>
        <div class="flex flex-col items-start gap-2">
          <UFormField label="Ecrire un commentaire" required>
            <UTextarea v-model="newReponseOfPost" />
          </UFormField>
          <UButton
            :disabled="newReponseOfPost === ''"
            :loading="isSubmittingComment"
            size="sm"
            class="w-3/4 md:w-1/2 lg:w-1/4"
            @click="handleAddComment"
          >
            Ajouter mon commentaire</UButton
          >
        </div>
        <p v-if="responses.length === 0" class="mt-4 text-(--label-text)">
          Aucun commentaire pour ce post. Ajoutez le premier.
        </p>
        <div v-else class="mt-6 mb-4 flex w-5/6 flex-col gap-2">
          <div v-for="response in responses" :key="response._id">
            <Comment :response="response" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
