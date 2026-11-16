import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Unit tests for plain TypeScript (utils). They run in Node without Nuxt, so
// only "~" needs resolving; Playwright covers the pages in uitest/.
export default defineConfig({
  resolve: {
    alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) }
  },
  test: {
    include: ['test/unit/**/*.test.ts'],
    environment: 'node'
  }
})
