/**
 * Scroll progress (0 to 1) through a tall section whose content is pinned.
 * Also written to the section as the CSS variable `--p`, so most of the motion
 * runs in CSS without a Vue render on every frame.
 *
 * The scene plays once: progress never goes back, and when it reaches the end
 * the section stops being pinned and keeps its final state (class
 * `fx-settled`, see main.css). Scrolling back up does not rewind it.
 */
export function useScrollScene(el: Ref<HTMLElement | null>) {
  const progress = ref(0)
  const settled = ref(false)
  let frame = 0
  let best = 0

  const stop = () => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }

  const settle = () => {
    const node = el.value
    if (!node || settled.value) return
    stop()
    const stage = node.querySelector<HTMLElement>('.fx-stage')
    const before = stage?.getBoundingClientRect().top ?? 0
    node.style.setProperty('--p', '1')
    node.classList.add('fx-settled')
    progress.value = 1
    settled.value = true
    // The section just lost its extra height: scroll by the same amount, so
    // what the visitor is looking at does not jump.
    const moved = (stage?.getBoundingClientRect().top ?? 0) - before
    if (moved) window.scrollBy({ top: moved, behavior: 'instant' })
  }

  const measure = () => {
    frame = 0
    const node = el.value
    if (!node) return
    // The pinned stage sits below the navigation bar (see .fx-stage).
    const stage = node.querySelector<HTMLElement>('.fx-stage')
    const offset = stage ? parseFloat(getComputedStyle(stage).top) || 0 : 0
    const travel = node.offsetHeight - (stage?.offsetHeight ?? window.innerHeight)
    const scrolled = offset - node.getBoundingClientRect().top
    const now = travel > 0 ? Math.min(Math.max(scrolled / travel, 0), 1) : 1
    best = Math.max(best, now)
    if (best >= 1) return settle()
    node.style.setProperty('--p', best.toFixed(4))
    // Coarse steps: enough for counters, and few renders.
    progress.value = Math.round(best * 200) / 200
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure)
  }

  onMounted(() => {
    // Reduced motion: no pinning, the final state at once.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return settle()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    measure()
  })
  onBeforeUnmount(stop)

  return { progress, settled }
}
