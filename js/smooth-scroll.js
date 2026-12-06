;(() => {
  const WHEEL_LERP = 0.12
  const MIN_JUMP_DURATION = 0.72
  const MAX_JUMP_DURATION = 1.25

  const easeInOutSine = progress =>
    0.5 - Math.cos(Math.PI * progress) / 2

  window.themeSmoothScrollTo = top => {
    if (!Number.isFinite(top)) return

    if (window.lenis) {
      const current = typeof window.lenis.scroll === 'number'
        ? window.lenis.scroll
        : window.scrollY
      const duration = Math.min(
        MAX_JUMP_DURATION,
        MIN_JUMP_DURATION + Math.abs(top - current) / 5500,
      )

      window.lenis.scrollTo(top, {
        duration,
        easing: easeInOutSine,
        lerp: 0,
      })
      return
    }

    window.scrollTo({ top, behavior: 'smooth' })
  }

  if (!window.Lenis) return

  window.lenis = new Lenis({
    lerp: WHEEL_LERP,
    smoothWheel: true,
    // Core page navigation remains interpolated; CSS still reduces decoration.
    respectReducedMotion: false,
    prevent: node => node.closest('.toc-sidebar') != null,
  })

  let rafId = 0

  function raf(time) {
    if (document.hidden) {
      rafId = 0
      return
    }
    window.lenis.raf(time)
    rafId = requestAnimationFrame(raf)
  }

  if (typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(raf)
      }
    })
  }

  rafId = requestAnimationFrame(raf)
})()
