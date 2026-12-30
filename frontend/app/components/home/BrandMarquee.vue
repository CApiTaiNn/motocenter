<script setup lang="ts">
defineProps<{ names: string[] }>()
</script>

<template>
  <section v-if="names.length" class="flex flex-col gap-6 overflow-hidden py-20 max-lg:py-12">
    <h2 class="px-[10%] max-lg:px-[5%]">{{ names.length }} marques référencées</h2>

    <!-- The list is doubled so the loop has no seam; the copy is hidden from
         screen readers. -->
    <div class="fx-row fx-outline text-[9vw] max-lg:text-[14vw]">
      <ul v-for="copy in 2" :key="copy" class="flex shrink-0" :aria-hidden="copy === 2">
        <li v-for="name in names" :key="name" class="px-[3vw] uppercase">{{ name }}</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.fx-row {
  display: flex;
  width: max-content;
}
@media (prefers-reduced-motion: no-preference) {
  .fx-row {
    animation: marquee 60s linear infinite;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fx-row {
    width: auto;
    flex-wrap: wrap;
  }
  .fx-row ul {
    flex-wrap: wrap;
  }
  .fx-row ul + ul {
    display: none;
  }
}
@keyframes marquee {
  to {
    transform: translateX(-50%);
  }
}
</style>
