<script setup lang="ts">
import type { IMessage } from '~/types/messages'
import Comment from '~/components/forum/Comment.vue'

const props = defineProps<{
  firstName?: string
  secondName?: string
  firstComments: IMessage[]
  secondComments: IMessage[]
}>()

const columns = computed(() => [
  { key: 'first', title: props.firstName ?? 'Moto 1', comments: props.firstComments, accent: true },
  { key: 'second', title: props.secondName ?? 'Moto 2', comments: props.secondComments, accent: false }
])
</script>

<template>
  <div class="flex items-start gap-8 max-lg:flex-col max-lg:items-center!">
    <div
      v-for="column in columns"
      :key="column.key"
      class="flex min-w-0 flex-1 flex-col gap-3"
    >
      <h4 class="mb-2 text-center" :class="{ 'text-(--ui-primary)': column.accent }">
        {{ column.title }}
      </h4>
      <template v-if="column.comments.length > 0">
        <Comment
          v-for="comment in column.comments"
          :key="comment._id"
          :response="comment"
        />
      </template>
      <p v-else class="py-4 text-center text-(--label-text)">
        Postez le premier commentaire !
      </p>
    </div>
  </div>
</template>
