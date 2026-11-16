<template>
  <div class="ambient-glow ambient-glow--left" aria-hidden="true" />
  <div class="ambient-glow ambient-glow--right" aria-hidden="true" />
</template>

<style scoped>
/* Red "light leak" glows fixed to the viewport corners, behind every element
   (z-index -1, above the page background only). Strength is set per theme in
   main.css. */
.ambient-glow {
  position: fixed;
  z-index: -1;
  width: min(70vw, 760px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--ui-primary) var(--ambient-glow-strength), transparent),
    transparent 70%
  );
  filter: blur(130px);
  pointer-events: none;
}

.ambient-glow--left {
  top: -12%;
  left: -22%;
}

.ambient-glow--right {
  right: -22%;
  bottom: -12%;
}

/* Offset breathing so the two lights take turns. */
@media (prefers-reduced-motion: no-preference) {
  .ambient-glow {
    animation: ambient-pulse 4s ease-in-out infinite;
  }
  .ambient-glow--right {
    animation-delay: -2s;
  }
}

@keyframes ambient-pulse {
  0%,
  100% {
    opacity: 0.65;
  }
  50% {
    opacity: 1;
  }
}
</style>
