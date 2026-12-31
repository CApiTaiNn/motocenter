<script setup lang="ts">
import { onMounted, ref, computed, nextTick, reactive } from 'vue'
import type { IMotorcycle } from '~/types/motorcycles'
import type { IMessage } from '~/types/messages'
import Comment from '~/components/forum/Comment.vue'
import { useAuth } from '~/composables/useAuth'
import { useConnexionModal } from '~/composables/useConnexionModal'

interface ICommentInput {
  motorcycleId: string
  motorcycleName: string
  brand: string
  content: string
  user: string
}

interface IMaxStats {
  maxYear: number
  maxEngineSize: number
  maxHorsePower: number
  maxTorque: number
  maxWeight: number
  maxConsumption: number
  maxAcceleration: number
  maxSpeedMax: number
  maxPrice: number
}

const route = useRoute()
const id = route.params.id as string
const { apiBase, appName } = useRuntimeConfig().public
// Fetched during SSR so the bike's name and specs are in the initial HTML
// (crawlable). The comments and stat bars stay client-side below.
const { data: m } = await useAsyncData(`motorcycle-${id}`, async () => {
  const data = await $fetch<{ motorcycles: IMotorcycle[] }>(
    `${apiBase}motorcycles`,
    { params: { filter: JSON.stringify({ _id: id }), project: 'all' } }
  )
  return data.motorcycles?.[0] ?? null
})

// A deleted or unknown id would otherwise render a blank page.
if (!m.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Moto introuvable',
    fatal: true
  })
}

useSeoMeta({
  title: () => m.value?.name ?? 'Moto',
  description: () =>
    m.value
      ? `${m.value.brand?.name ?? ''} ${m.value.name} : fiche technique et caractéristiques.`.trim()
      : `Fiche technique et caractéristiques moto sur ${appName}.`
})
const commentsMotorcycle = ref<IMessage[]>([])
const comment = ref<ICommentInput>({
  motorcycleId: id,
  motorcycleName: '',
  brand: '',
  content: '',
  user: ''
})
const messagePosted = ref<boolean>(false)
const isPosting = ref(false)
const { isAuthenticated, user } = useAuth()
const { open } = useConnexionModal()
const toast = useToast()
const router = useRouter()

// Go back where the user came from, or home on a deep link (no history).
const goBack = () => {
  if (import.meta.client && window.history.length > 1) router.back()
  else navigateTo('/')
}

const statsRef = ref<HTMLElement | null>(null)
const countStarted = ref(false)

const fieldCategories = {
  numbers: [
    'year',
    'engine_size',
    'horsePower',
    'torque',
    'weight',
    'consumption',
    'acceleration',
    'speedMax',
    'price'
  ],
  sound: 'soundLink',
  image: 'imageUrl'
}

const fieldMaxRef = reactive<Record<string, number>>({
  year: 2030,
  engine_size: 2000,
  horsePower: 200,
  torque: 200,
  weight: 300,
  consumption: 15,
  acceleration: 15,
  speedMax: 320,
  price: 30000
})

const fieldLabels: Record<string, string> = {
  year: 'Année',
  engine_size: 'Cylindrée',
  horsePower: 'Puissance',
  torque: 'Couple',
  weight: 'Poids',
  consumption: 'Consommation',
  acceleration: '0 à 100 km/h',
  speedMax: 'Vitesse max',
  price: 'Prix'
}

const statsNumbers = computed(() => {
  if (!m.value) return []
  return fieldCategories.numbers
    .filter((key) => m.value![key as keyof IMotorcycle] !== undefined)
    .map((key) => {
      const raw = Number(m.value![key as keyof IMotorcycle])
      const ref = fieldMaxRef[key] ?? raw
      const normalized = key === 'year' ? raw - 1950 : raw
      const refNorm = key === 'year' ? ref - 1950 : ref
      return {
        key,
        label: fieldLabels[key] ?? key,
        value: raw,
        percent: Math.min((normalized / refNorm) * 100, 100)
      }
    })
})

const statsGroups = computed(() => {
  const groups: Record<string, string[]> = {
    Moteur: ['engine_size', 'horsePower', 'torque'],
    Performances: ['acceleration', 'speedMax', 'consumption'],
    'Caractéristiques générales': ['year', 'weight', 'price']
  }
  return Object.entries(groups)
    .map(([label, keys]) => ({
      label,
      stats: statsNumbers.value.filter((s) => keys.includes(s.key))
    }))
    .filter((g) => g.stats.length > 0)
})

const STAT_UNITS: Record<string, string> = {
  engine_size: 'cc',
  horsePower: 'ch',
  torque: 'Nm',
  weight: 'kg',
  consumption: 'L/100 km',
  acceleration: 's',
  speedMax: 'km/h',
  price: '€'
}
// The year is not a quantity: no thousands separator.
const formatStat = (key: string, value: number) =>
  `${key === 'year' ? value : value.toLocaleString('fr-FR')} ${STAT_UNITS[key] ?? ''}`.trim()

// The four figures shown beside the name, when the bike has them.
const keyFigures = computed(() => {
  const bike = m.value
  if (!bike) return []
  return [
    { label: 'Puissance', value: bike.horsePower, unit: 'ch' },
    { label: 'Couple', value: bike.torque, unit: 'Nm' },
    { label: 'Poids', value: bike.weight, unit: 'kg' },
    { label: 'Prix', value: bike.price, unit: '€' }
  ]
    .filter((figure) => figure.value != null)
    .map((figure) => ({ ...figure, value: Number(figure.value).toLocaleString('fr-FR') }))
})

async function fetchMax() {
  const data = await $fetch<IMaxStats>(`${apiBase}motorcycles/max-stats`)
  fieldMaxRef.year = data.maxYear
  fieldMaxRef.engine_size = data.maxEngineSize
  fieldMaxRef.horsePower = data.maxHorsePower
  fieldMaxRef.torque = data.maxTorque
  fieldMaxRef.weight = data.maxWeight
  fieldMaxRef.consumption = data.maxConsumption
  fieldMaxRef.acceleration = data.maxAcceleration
  fieldMaxRef.speedMax = data.maxSpeedMax
  fieldMaxRef.price = data.maxPrice
}

async function fetchMessages() {
  const post1 = m.value?.post
  if (post1) {
    const data = await $fetch<{ messages: IMessage[] }>(
      `${apiBase}posts/${post1}/responses`,
      {
        params: {
          project: 'content, user, createdAt, like, dislike,usersLikeId,usersDislikeId',
          deep: true,
          limit: 5
        }
      }
    )
    commentsMotorcycle.value = data.messages
  }
}

async function postComment() {
  if (!comment.value.content || !comment.value.motorcycleId) return
  if (isPosting.value) return
  isPosting.value = true

  let postId = m.value?.post
  if (!postId && user.value) {
    try {
      const newPost = await $fetch<{ _id: string }>(`${apiBase}posts`, {
        method: 'POST',
        credentials: 'include',
        body: {
          title: m.value?.name,
          brand: m.value?.brand.name,
          category: 'model',
          content: `Discussion autour de la ${m.value?.brand.name} ${m.value?.name}`,
          isNewMotoComment: true,
          motorcycleId: m.value?._id
        }
      })

      postId = newPost._id

      if (m.value) {
        m.value.post = postId
      }
    } catch (error) {
      console.error('Error creating post:', error)
      toast.add({
        title: 'Erreur',
        description: "La discussion n'a pas pu être créée.",
        color: 'error'
      })
      isPosting.value = false
      return
    }
  }

  try {
    await $fetch(`${apiBase}messages`, {
      method: 'POST',
      credentials: 'include',
      body: {
        content: comment.value.content,
        reference: postId,
        referenceModel: 'Post'
      }
    })
    messagePosted.value = true
  } catch (error) {
    console.error('Error posting comment:', error)
    toast.add({
      title: 'Erreur',
      description: apiErrorMessage(error, "Votre commentaire n'a pas pu être ajouté."),
      color: 'error'
    })
  } finally {
    isPosting.value = false
  }
  await fetchMessages()
}

onMounted(async () => {
  // Client-only: max-stats drive the visual bars, comments are user content.
  await fetchMax()
  await fetchMessages()

  // The bars grow when the stats block scrolls into view.
  await nextTick()
  if (statsRef.value) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          countStarted.value = true
          observer.disconnect()
        }
      },
      { threshold: 0.3 }
    )
    observer.observe(statsRef.value)
  }
})
</script>

<template>
  <div v-if="m" class="flex flex-col pb-16">
    <section class="grid items-center gap-10 px-[10%] pt-6 pb-16 max-lg:px-[8%] max-md:px-[5%] lg:grid-cols-[5fr_6fr]">
      <div class="flex flex-col gap-6">
        <UButton
          variant="link"
          color="neutral"
          icon="i-lucide-arrow-left"
          class="-ml-2 self-start px-2"
          @click="goBack"
        >
          Retour
        </UButton>
        <div class="flex flex-col gap-2">
          <span class="text-sm text-(--label-text)">
            {{ m.brand.name }} · {{ m.year }}
            <template v-if="m.engine_size"> · {{ m.engine_size }} cm³</template>
          </span>
          <h1 class="max-lg:text-4xl!">{{ m.name }}</h1>
        </div>

        <dl v-if="keyFigures.length" class="grid grid-cols-4 gap-4 border-y border-(--border-gray) py-5 max-sm:grid-cols-2">
          <div v-for="figure in keyFigures" :key="figure.label" class="flex flex-col gap-1">
            <dt class="text-xs text-(--label-text)">{{ figure.label }}</dt>
            <dd class="font-['krona-one'] text-lg whitespace-nowrap tabular-nums max-lg:text-base">
              {{ figure.value }}
              <span class="text-xs text-(--label-text)">{{ figure.unit }}</span>
            </dd>
          </div>
        </dl>

        <div class="flex flex-wrap items-center gap-4">
          <UButton
            size="xl"
            color="primary"
            class="px-8 text-white"
            :to="{ path: '/comparo', query: { first: m._id } }"
          >
            Comparer avec une autre moto
          </UButton>
          <ShareButton :title="m.name" />
        </div>
      </div>

      <img
        v-if="m.imageUrl"
        v-reveal
        :src="motorcycleImage(m.imageUrl)"
        :alt="`Image de la moto ${m.name}`"
        fetchpriority="high"
        class="max-h-[60vh] w-full object-contain"
        @error="restoreMotorcycleImage($event, m.imageUrl)"
      />
      <div v-else class="flex min-h-60 items-center justify-center">
        <UIcon name="i-lucide-bike" class="size-20 text-(--label-text) opacity-40" aria-hidden="true" />
      </div>
    </section>

    <section ref="statsRef" class="band flex flex-col gap-8 px-[10%] py-16 max-lg:px-[8%] max-md:px-[5%]">
      <h2 class="max-lg:text-2xl!">Caractéristiques</h2>
      <div class="grid gap-x-16 gap-y-10 lg:grid-cols-3">
        <div v-for="group in statsGroups" :key="group.label" class="flex flex-col gap-5">
          <h3 class="font-['krona-one'] text-sm! tracking-[0.08em] text-(--ui-primary) uppercase">
            {{ group.label }}
          </h3>
          <dl class="flex flex-col gap-5">
            <div v-for="stat in group.stats" :key="stat.label" class="flex flex-col gap-2">
              <div class="flex items-baseline justify-between gap-4">
                <dt class="text-sm text-(--label-text)">{{ stat.label }}</dt>
                <dd class="font-semibold tabular-nums">{{ formatStat(stat.key, stat.value) }}</dd>
              </div>
              <!-- Share of the highest value in the catalogue. -->
              <div v-if="stat.key !== 'year'" class="h-1.5 w-full bg-(--color-track-bg)" aria-hidden="true">
                <div
                  class="bar-fill h-full bg-(--ui-primary)"
                  :style="{ width: (countStarted ? stat.percent : 0) + '%' }"
                ></div>
              </div>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="flex flex-col gap-6 px-[10%] py-16 max-lg:px-[8%] max-md:px-[5%]">
      <h2 class="max-lg:text-2xl!">Son moteur</h2>
      <AudioPlayer v-if="m.soundLink" :src="m.soundLink" />
      <p v-else class="text-(--label-text)">Aucun extrait audio disponible pour cette moto.</p>
    </section>

    <section class="band grid gap-12 px-[10%] py-16 max-lg:px-[8%] max-md:px-[5%] lg:grid-cols-[6fr_5fr]">
      <div class="flex flex-col gap-6">
        <h2 class="max-lg:text-2xl!">Commentaires présents sur la moto</h2>
        <div
          v-if="commentsMotorcycle.length > 0"
          class="rounded-lg border border-(--border-gray) bg-(--background) p-6 max-md:p-4"
        >
          <div v-for="motoComment in commentsMotorcycle" :key="motoComment._id">
            <Comment :response="motoComment" />
          </div>
        </div>
        <p v-else class="text-(--label-text)">Aucun commentaire sur la moto, ajouter le premier.</p>
      </div>

      <div class="self-start rounded-lg border border-(--border-gray) bg-(--background) p-8 max-md:p-5">
        <div v-if="!isAuthenticated" class="flex flex-col gap-4">
          <h3>Rejoignez la communauté</h3>
          <p class="text-(--label-text)">
            Connectez-vous pour débattre et partager vos avis sur cette moto.
          </p>
          <UButton color="primary" size="xl" class="cursor-pointer self-start px-8 text-white!" @click="open()">
            Se connecter
          </UButton>
        </div>
        <div v-else-if="!messagePosted" class="flex flex-col gap-5">
          <h4>
            Déjà roulé sur cette moto ?<br />
            Faites le savoir à la communauté !
          </h4>
          <UTextarea
            v-model="comment.content"
            size="xl"
            :rows="5"
            placeholder="Un retour d'expérience, un conseil d'entretien ou encore une question"
          />
          <UButton
            class="self-end px-8"
            size="xl"
            :loading="isPosting"
            :disabled="!comment.content"
            @click="postComment"
            >Poster</UButton
          >
        </div>
        <div v-else class="flex flex-col gap-4">
          <h4>Merci pour votre contribution !</h4>
          <p>
            Votre commentaire a été posté avec succès. Il apparaîtra dans la
            section des commentaires correspondante.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.band {
  background-color: var(--background-secondary);
}

/* The bars grow once, when the block scrolls into view. */
.bar-fill {
  transition: width 1.2s cubic-bezier(0.16, 1, 0.3, 1);
}
@media (prefers-reduced-motion: reduce) {
  .bar-fill {
    transition: none;
  }
}
</style>
