import type { Ref } from 'vue'
import type { IMotorcycle } from '~/types/motorcycles'
import type { IMessage } from '~/types/messages'

/**
 * Comments of the two compared bikes, and the form state to post a new one.
 * A bike with no discussion yet gets one on its first comment.
 */
export function useComparoComments(
  motorcycle1: Ref<IMotorcycle | undefined>,
  motorcycle2: Ref<IMotorcycle | undefined>
) {
  const apiBase = useRuntimeConfig().public.apiBase
  const toast = useToast()

  const commentsMotorcycle1 = ref<IMessage[]>([])
  const commentsMotorcycle2 = ref<IMessage[]>([])
  const draft = ref({ motorcycleId: '', content: '' })
  const isPosting = ref(false)
  const messagePosted = ref(false)

  const loadComments = (postId: string) =>
    $fetch<{ messages: IMessage[] }>(`${apiBase}posts/${postId}/responses`, {
      params: {
        project:
          'content, user, createdAt, like, dislike,usersLikeId,usersDislikeId',
        deep: true,
        limit: 5
      }
    })

  async function fetchComments() {
    const post1 = motorcycle1.value?.post
    const post2 = motorcycle2.value?.post
    const [data1, data2] = await Promise.all([
      post1 ? loadComments(post1) : null,
      post2 ? loadComments(post2) : null
    ])
    if (data1) commentsMotorcycle1.value = data1.messages
    if (data2) commentsMotorcycle2.value = data2.messages
  }

  async function createPost(motorcycle: IMotorcycle) {
    const newPost = await $fetch<{ _id: string }>(`${apiBase}posts`, {
      method: 'POST',
      credentials: 'include',
      body: {
        title: motorcycle.name,
        brand: motorcycle.brand.name,
        category: 'model',
        content: `Discussion autour de la ${motorcycle.brand.name} ${motorcycle.name}`,
        isNewMotoComment: true,
        motorcycleId: motorcycle._id
      }
    })
    motorcycle.post = newPost._id
    return newPost._id
  }

  async function postComment() {
    if (!draft.value.content || !draft.value.motorcycleId) return
    if (isPosting.value) return

    const motorcycle =
      motorcycle1.value?._id === draft.value.motorcycleId
        ? motorcycle1.value
        : motorcycle2.value
    if (!motorcycle) return

    isPosting.value = true
    try {
      let postId = motorcycle.post
      if (!postId) {
        try {
          postId = await createPost(motorcycle)
        } catch (error) {
          console.error('Error creating post:', error)
          toast.add({
            title: 'Erreur',
            description: "La discussion n'a pas pu être créée.",
            color: 'error'
          })
          return
        }
      }

      try {
        const response = await $fetch.raw(`${apiBase}messages`, {
          method: 'POST',
          credentials: 'include',
          body: {
            content: draft.value.content,
            reference: postId,
            referenceModel: 'Post'
          }
        })
        if (response.ok) {
          toast.add({
            title: 'Succès',
            description: 'Votre commentaire a été ajouté.',
            color: 'success'
          })
        }
        messagePosted.value = true
      } catch (error) {
        console.error('Error posting comment:', error)
        toast.add({
          title: 'Erreur',
          description: apiErrorMessage(error, "Votre commentaire n'a pas pu être ajouté."),
          color: 'error'
        })
      }
    } finally {
      isPosting.value = false
    }

    await fetchComments()
  }

  return {
    commentsMotorcycle1,
    commentsMotorcycle2,
    draft,
    isPosting,
    messagePosted,
    fetchComments,
    postComment
  }
}
