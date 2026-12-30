<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const appName: string = useRuntimeConfig().public.appName
const { user, logout } = useAuth()

const menuItems = computed<DropdownMenuItem[][]>(() => [
  [{ label: user.value?.pseudo ?? 'Admin', type: 'label' }],
  [
    { label: 'Retour au site', icon: 'i-lucide-arrow-left', to: '/' },
    {
      label: 'Se déconnecter',
      icon: 'i-lucide-log-out',
      color: 'error',
      onSelect: async () => {
        await logout()
        await navigateTo('/')
      }
    }
  ]
])
</script>

<template>
  <header
    class="header sticky top-0 z-50 border-b backdrop-blur-lg"
  >
    <div
      class="mx-auto flex h-[64px] max-w-[1400px] items-center justify-between px-6"
    >
      <div class="flex items-center gap-3">
        <span
          class="font-['krona-one'] text-lg tracking-[0.08em] text-(--text-color) uppercase"
          >{{ appName }}</span
        >
        <span
          class="brand-tag rounded-[4px] border px-2 py-1 text-xs font-bold tracking-[0.2em] text-(--ui-primary) uppercase"
          >BACK OFFICE</span
        >
      </div>
      <UDropdownMenu :items="menuItems" :content="{ align: 'end' }">
        <UButton
          color="neutral"
          variant="ghost"
          :avatar="{ src: user?.image || undefined, alt: user?.pseudo ?? 'Admin', icon: 'i-lucide-circle-user-round' }"
          :label="user?.pseudo"
          trailing-icon="i-lucide-chevron-down"
          aria-label="Menu du compte"
        />
      </UDropdownMenu>
    </div>
  </header>
</template>

<style scoped>
/* color-mix backgrounds/borders kept in scoped CSS — not expressible as tokens */
.header {
  background: color-mix(in srgb, var(--ui-bg) 80%, transparent);
  border-bottom-color: color-mix(in srgb, var(--ui-border) 60%, transparent);
}

.brand-tag {
  background: color-mix(in srgb, var(--ui-primary) 12%, transparent);
  border-color: color-mix(in srgb, var(--ui-primary) 30%, transparent);
}
</style>
