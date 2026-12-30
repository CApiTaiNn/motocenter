<script setup lang="ts">
const { appName } = useRuntimeConfig().public

useSeoMeta({
  title: 'Mentions légales',
  description: `Éditeur, hébergeur et informations légales du site ${appName}.`
})
</script>

<template>
  <LegalPage title="Mentions légales" updated="21 août 2026">
    <h2>Éditeur du site</h2>
    <p>
      Le site {{ appName }} est édité par <strong>[À COMPLÉTER : raison sociale]</strong>,
      [À COMPLÉTER : forme juridique et capital social], dont le siège est situé
      [À COMPLÉTER : adresse].
    </p>
    <ul>
      <li>Numéro SIRET : [À COMPLÉTER]</li>
      <li>Numéro de TVA intracommunautaire : [À COMPLÉTER]</li>
      <li>Adresse électronique : contact@perforum.fr</li>
      <li>Téléphone : [À COMPLÉTER]</li>
    </ul>

    <h2>Directeur de la publication</h2>
    <p>
      Le directeur de la publication est [À COMPLÉTER : nom du responsable].
    </p>

    <h2>Hébergement</h2>
    <p>
      Le site est hébergé par ses prestataires d'infrastructure :
    </p>
    <ul>
      <li>
        Frontend : Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789,
        États-Unis.
      </li>
      <li>
        Backend : Render Services, Inc., 525 Brannan Street Suite 300,
        San Francisco, CA 94107, États-Unis.
      </li>
    </ul>

    <h2>Propriété intellectuelle</h2>
    <p>
      Le contenu du site (textes, images, logos, marques) est protégé par le
      droit de la propriété intellectuelle. Toute reproduction sans autorisation
      est interdite.
    </p>

    <h2>Crédits</h2>
    <p>
      La moto en 3D de la page d'accueil reprend le modèle
      <a
        href="https://sketchfab.com/3d-models/suzuki-gsxr-750-3e05cd872ef0458ca3d6b0770bb03622"
        target="_blank"
        rel="noopener"
        >« Suzuki GSXR 750 »</a
      >
      de
      <a href="https://sketchfab.com/kaleemullah550" target="_blank" rel="noopener">Silyboy</a>,
      sous licence
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener"
        >CC BY 4.0</a
      >.
    </p>

    <h2>Contact</h2>
    <p>
      Pour toute question, écrivez à
      <a href="mailto:contact@perforum.fr">contact@perforum.fr</a>.
    </p>
  </LegalPage>
</template>
