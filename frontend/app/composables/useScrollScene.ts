/**
 * Scroll progress (0 to 1) through a tall section whose content is pinned.
 * Also written to the section as the CSS variable `--p`, so most of the motion
 * runs in CSS without a Vue render on every frame.
 */
export function useScrollScene(el: Ref<HTMLElement | null>) {
  const progress = ref(0)
  let frame = 0

  const measure = () => {
    frame = 0
    const node = el.value
    if (!node) return
    // The pinned stage sits below the navigation bar (see .fx-stage).
    const stage = node.querySelector<HTMLElement>('.fx-stage')
    const offset = stage ? parseFloat(getComputedStyle(stage).top) || 0 : 0
    const travel = node.offsetHeight - (stage?.offsetHeight ?? window.innerHeight)
    const scrolled = offset - node.getBoundingClientRect().top
    const p = travel > 0 ? Math.min(Math.max(scrolled / travel, 0), 1) : 1
    node.style.setProperty('--p', p.toFixed(4))
    // Coarse steps: enough for counters, and few renders.
    progress.value = Math.round(p * 200) / 200
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure)
  }

  onMounted(() => {
    // Reduced motion: the scene is not pinned (see .scene in main.css) and
    // shows its end state.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.value?.style.setProperty('--p', '1')
      progress.value = 1
      return
    }
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    measure()
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    if (frame) cancelAnimationFrame(frame)
  })

  return progress
}
