// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2026-05-12',
  devtools: { enabled: true },

  // vue-countup-v3's package "main" is a UMD build with no ESM exports, which
  // breaks `import CountUp from 'vue-countup-v3'` during SSR. Transpiling it
  // makes Vite bundle the ESM build (which does export a default) instead.
  build: {
    transpile: ['vue-countup-v3']
  },

  alias: {
    '@': fileURLToPath(new URL('./app/assets', import.meta.url)),
  },

  components: [
    {
      path: '~/components',
      pathPrefix: false
    }
  ],

  runtimeConfig: {
    public: {
      appName: process.env.NUXT_PUBLIC_APP_NAME || 'Perforum',
      // Public site URL used in the sitemap. Empty uses the request's domain.
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || '',
      apiBase:
        process.env.NUXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1/',
      // Google OAuth client id. Empty when unset, which hides the Google button.
      googleClientId: process.env.NUXT_PUBLIC_GOOGLE_CLIENT_ID || '',
      // Map tiles and driving routes. Empty falls back to free public
      // servers with no service guarantee (fine for local work only).
      maptilerKey: process.env.NUXT_PUBLIC_MAPTILER_KEY || '',
      orsKey: process.env.NUXT_PUBLIC_ORS_KEY || ''
    }
  },

  modules: ['@nuxt/eslint', '@nuxt/ui', 'nuxt-charts'],
  css: [
    '~/assets/css/main.css',
    'leaflet/dist/leaflet.css',
    'leaflet-draw/dist/leaflet.draw.css',
    'leaflet.markercluster/dist/MarkerCluster.css',
    'leaflet.markercluster/dist/MarkerCluster.Default.css'
  ],
  vite: {
    // Chargé au clic (vue 3D) : sans pré-bundling, Vite rechargerait la page en
    // dev à la première ouverture.
    optimizeDeps: { include: ['maplibre-gl'] }
  },
  icon: {
    provider: 'server',
    serverBundle: {
      collections: ['lucide']
    }
  },
  eslint: {}
})
