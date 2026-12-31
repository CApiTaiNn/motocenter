<script setup lang="ts">
import HeaderInfo from '../../components/global/HeaderInfo.vue'
import RideBrowseMap from '../../components/ride/RideBrowseMap.vue'

useSeoMeta({
  title: 'Balades à moto',
  description: 'Découvrez et partagez des itinéraires de balades à moto.'
})
</script>
<template>
  <div>
    <HeaderInfo :scroll-to-element-id="'map'" compact>
      <template #title>
        <h1>Les <span class="text-(--ui-primary)">balades</span> des membres</h1>
      </template>
      <template #subtitle>
        <p>Tracé, distance et durée de chaque balade, sur une carte en relief.</p>
      </template>
    </HeaderInfo>

    <RideBrowseMap />
  </div>
</template>
