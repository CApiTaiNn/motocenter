<script setup lang="ts">
import HeaderInfo from '~/components/global/HeaderInfo.vue'
import OwnerReportForm from '~/components/motorcycle/OwnerReportForm.vue'

useSeoMeta({
  title: 'Partagez les données de votre moto',
  description:
    "Consommation réelle, entretien, points forts et faibles : aidez les motards à choisir avec l'expérience des propriétaires."
})
</script>

<template>
  <div class="px-4 pb-16">
    <HeaderInfo scroll-to-element-id="contribution" compact>
      <template #title>
        <h1>
          Votre moto, <br />
          <span class="text-(--ui-primary)">vos vrais chiffres</span>
        </h1>
      </template>
      <template #subtitle>
        <p>
          Consommation réelle, entretien, qualités et défauts : ce que vous
          savez de votre moto aide les autres à choisir la leur.
        </p>
      </template>
    </HeaderInfo>
    <OwnerReportForm id="contribution" />
  </div>
</template>
