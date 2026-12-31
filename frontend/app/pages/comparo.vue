<script setup lang="ts">
import type { IMotorcycle } from '~/types/motorcycles'
import ResultatFieldNumber from '~/components/card/ResultatFieldNumber.vue'
import ResultatFieldImg from '~/components/card/ResultatFieldImg.vue'
import ResultatFieldSound from '~/components/card/ResultatFieldSound.vue'
import MotocyclesForm from '~/components/form/MotocyclesForm.vue'
import DualMotorcycle from '~/components/card/DualMotorcycle.vue'
import ComparoCarousels from '~/components/comparo/ComparoCarousels.vue'
import ComparoCommentColumns from '~/components/comparo/ComparoCommentColumns.vue'
import ComparoReviewForm from '~/components/comparo/ComparoReviewForm.vue'
import { buildComparison, type IComparison } from '~/utils/comparison'

useSeoMeta({
  title: 'Comparateur de motos',
  description:
    'Comparez deux motos côte à côte : puissance, couple, prix, son et plus.'
})

type ResultTab = 'stats' | 'images' | 'sons' | 'comments'

const apiBase = useRuntimeConfig().public.apiBase
const toast = useToast()

const motorcycle1 = ref<IMotorcycle>()
const motorcycle2 = ref<IMotorcycle>()
const motorcycle1Id = ref<string>('')
const motorcycle2Id = ref<string>('')
const motorcycle1PreviewUrl = ref<string>('')
const motorcycle2PreviewUrl = ref<string>('')

const showResultat = ref(false)
const loadingResultat = ref(false)
const resultatTemplate = useTemplateRef('resultat')
const comparison = ref<IComparison>({ numbers: [], sounds: [], images: [] })
const activeResultTab = ref<ResultTab>('stats')

const {
  commentsMotorcycle1,
  commentsMotorcycle2,
  draft,
  isPosting,
  messagePosted,
  fetchComments,
  postComment
} = useComparoComments(motorcycle1, motorcycle2)

const optionMotorcycles = computed(() => {
  if (!motorcycle1.value || !motorcycle2.value) return []
  return [
    { label: motorcycle1.value.name, value: motorcycle1.value._id },
    { label: motorcycle2.value.name, value: motorcycle2.value._id }
  ]
})

const resultTabs = computed(() => {
  const tabs: { label: string; key: ResultTab }[] = []
  if (comparison.value.numbers.length > 0) tabs.push({ label: 'Performances', key: 'stats' })
  if (comparison.value.images.length > 0) tabs.push({ label: 'Look', key: 'images' })
  if (comparison.value.sounds.length > 0) tabs.push({ label: 'Son', key: 'sons' })
  tabs.push({ label: 'Avis', key: 'comments' })
  return tabs
})

// True when both sides point at the same bike — a degenerate comparison
// ($in dedups to one document, so both columns would be identical).
const sameMotorcycle = computed(
  () => !!motorcycle1Id.value && motorcycle1Id.value === motorcycle2Id.value
)

async function fetchMotocycles() {
  loadingResultat.value = true
  showResultat.value = false
  try {
    const data = await $fetch<{ motorcycles: IMotorcycle[] }>(
      `${apiBase}motorcycles`,
      {
        params: {
          filter: JSON.stringify({
            _id: { $in: [motorcycle1Id.value, motorcycle2Id.value] }
          }),
          project: 'all'
        }
      }
    )
    motorcycle1.value = data.motorcycles.find(
      (m) => m._id === motorcycle1Id.value
    )
    motorcycle2.value = data.motorcycles.find(
      (m) => m._id === motorcycle2Id.value
    )

    // If either id didn't resolve (e.g. an unavailable/private bike), don't show
    // a half-empty comparison.
    if (!motorcycle1.value || !motorcycle2.value) {
      showResultat.value = false
      return
    }

    // Single source of truth for the DualMotorcycle preview: derive it from the
    // resolved bikes so it stays correct whichever input path was used (carousel
    // or the form).
    motorcycle1PreviewUrl.value = motorcycle1.value.imageUrl ?? ''
    motorcycle2PreviewUrl.value = motorcycle2.value.imageUrl ?? ''

    comparison.value = buildComparison(motorcycle1.value, motorcycle2.value)
    fetchComments()
    showResultat.value = true
    await nextTick()
    resultatTemplate.value?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
  } catch (error) {
    console.error('Erreur comparaison:', error)
    toast.add({
      title: 'Erreur',
      description: "La comparaison n'a pas pu être chargée.",
      color: 'error'
    })
  } finally {
    loadingResultat.value = false
  }
}

function handleCaroussel(_id: string, imgUrl: string) {
  if (motorcycle1Id.value && motorcycle2Id.value) {
    handleDelete()
  }
  if (!motorcycle1Id.value) {
    motorcycle1Id.value = _id
    motorcycle1PreviewUrl.value = imgUrl
  } else if (!motorcycle2Id.value) {
    motorcycle2Id.value = _id
    motorcycle2PreviewUrl.value = imgUrl
  }
}

function handleDelete(side?: 'left' | 'right') {
  if (side === 'left' || !side) {
    motorcycle1Id.value = ''
    motorcycle1.value = undefined
    motorcycle1PreviewUrl.value = ''
  }
  if (side === 'right' || !side) {
    motorcycle2Id.value = ''
    motorcycle2.value = undefined
    motorcycle2PreviewUrl.value = ''
  }
  showResultat.value = false
}

// A bike's own page links here with that bike already chosen (?first=<id>).
const route = useRoute()
onMounted(async () => {
  const first = route.query.first
  if (typeof first !== 'string' || motorcycle1Id.value) return
  // Shown in the bar at the bottom, like a bike picked from a carousel.
  const data = await $fetch<{ motorcycles: IMotorcycle[] }>(`${apiBase}motorcycles`, {
    params: { filter: JSON.stringify({ _id: first }), project: 'name,imageUrl,brand' }
  }).catch(() => null)
  const bike = data?.motorcycles[0]
  if (!bike || motorcycle1Id.value) return
  motorcycle1.value = bike
  motorcycle1PreviewUrl.value = bike.imageUrl ?? ''
  motorcycle1Id.value = bike._id
})

// Auto-trigger comparison the moment two *different* motorcycles are picked.
watch([motorcycle1Id, motorcycle2Id], ([id1, id2]) => {
  if (id1 && id2 && id1 !== id2) {
    fetchMotocycles()
  } else {
    showResultat.value = false
  }
})
</script>

<template>
  <div class="overflow-x-hidden">
    <AmbientGlow />
    <div class="relative z-10">
    <HeaderInfo :scroll-to-element-id="'form'" compact>
      <template #title>
        <h1>Comparez <span class="text-(--ui-primary)">deux motos</span></h1>
      </template>
      <template #subtitle>
        <p>Puissance, couple, poids, prix et son moteur, côte à côte.</p>
      </template>
    </HeaderInfo>
    <div class="mt-8 flex flex-col justify-center gap-16">
      <div id="form" v-reveal class="flex flex-col items-center justify-center gap-6">
        <div class="flex justify-center gap-8 max-lg:flex-col! max-lg:items-center">
          <MotocyclesForm v-model="motorcycle1Id" form-title="Moto 1" />
          <UIcon
            name="i-lucide-arrow-left-right"
            class="size-8 self-center text-(--ui-primary) max-lg:rotate-90"
            aria-hidden="true"
          />
          <MotocyclesForm v-model="motorcycle2Id" form-title="Moto 2" />
        </div>
        <p v-if="!motorcycle1Id || !motorcycle2Id" class="text-center text-sm text-gray-500 italic">
          Sélectionnez deux motos pour lancer la comparaison.
        </p>
        <p v-else-if="sameMotorcycle" class="text-center text-sm text-(--ui-error) italic">
          Choisissez deux motos différentes pour les comparer.
        </p>
      </div>
      <div
        v-if="loadingResultat"
        class="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4"
      >
        <USkeleton class="mx-auto h-10 w-80 rounded-lg" />
        <USkeleton
          v-for="n in 4"
          :key="n"
          class="h-16 w-full rounded-lg"
        />
      </div>
      <Transition>
        <div v-if="showResultat" ref="resultat" class="scroll-mt-24">
          <nav class="mx-auto mb-12 flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-lg border border-(--border-gray) bg-(--background) p-1" role="tablist">
            <button
              v-for="tab in resultTabs"
              :key="tab.key"
              type="button"
              :class="[
                'cursor-pointer rounded-md border-none bg-transparent px-6 py-2 font-[\'Poppins\',sans-serif] text-base font-medium whitespace-nowrap text-(--text-color) decoration-(--ui-primary) decoration-2 underline-offset-6 transition-[background-color,text-decoration-color] duration-200 ease-[ease]',
                activeResultTab === tab.key
                  ? 'font-semibold underline'
                  : 'hover:bg-(--ui-primary)/5'
              ]"
              role="tab"
              :aria-selected="activeResultTab === tab.key"
              @click="activeResultTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </nav>

          <div v-show="activeResultTab === 'stats'" class="tab-panel flex flex-col gap-6">
            <div v-for="field in comparison.numbers" :key="field.fieldName">
              <ResultatFieldNumber
                :field-name="field.fieldName"
                :first-value="field.firstValue"
                :second-value="field.secondValue"
              />
            </div>
          </div>
          <div v-show="activeResultTab === 'images'" class="tab-panel">
            <div v-for="field in comparison.images" :key="field.fieldName">
              <ResultatFieldImg
                :field-name="field.fieldName"
                :first-value="field.firstValue"
                :second-value="field.secondValue"
              />
            </div>
          </div>
          <div v-show="activeResultTab === 'sons'" class="tab-panel">
            <div v-for="field in comparison.sounds" :key="field.fieldName">
              <ResultatFieldSound
                :field-name="field.fieldName"
                :first-value="field.firstValue"
                :second-value="field.secondValue"
              />
            </div>
          </div>
          <div v-show="activeResultTab === 'comments'" class="tab-panel">
            <ComparoCommentColumns
              :first-name="motorcycle1?.name"
              :second-name="motorcycle2?.name"
              :first-comments="commentsMotorcycle1"
              :second-comments="commentsMotorcycle2"
            />
          </div>
          <ComparoReviewForm
            v-model="draft"
            :options="optionMotorcycles"
            :placeholder="motorcycle1?.name"
            :is-posting="isPosting"
            :message-posted="messagePosted"
            @submit="postComment"
          />
        </div>
      </Transition>
      <div class="flex flex-col gap-20 pb-56">
        <ComparoCarousels @selected="handleCaroussel" />
        <div class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center">
          <DualMotorcycle
            class="pointer-events-auto"
            :left-motorcycle-url="motorcycle1PreviewUrl"
            :right-motorcycle-url="motorcycle2PreviewUrl"
            :left-name="motorcycle1?.name"
            :right-name="motorcycle2?.name"
            @delete="handleDelete"
          />
        </div>
      </div>
      <br />
    </div>
    </div>
  </div>
</template>

<style scoped>
/* Animation on tab switch */
.tab-panel {
  animation: tab-fade 0.2s ease-out;
}

@keyframes tab-fade {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Transitions */
.v-enter-active,
.v-leave-active {
  transition: opacity 0.5s ease;
}

.v-enter-from,
.v-leave-to {
  opacity: 0;
}
</style>
