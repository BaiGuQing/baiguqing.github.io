;(() => {
  const WHEEL_LERP = 0.12
  const MIN_JUMP_DURATION = 0.72
  const MAX_JUMP_DURATION = 1.25
  // Past 2K physical width (including Windows 125%/150% DPI scaling on 2560x1440),
  // hand wheel scrolling to the browser's compositor thread so frames stay ~7ms
  // instead of main-thread-bound ~21-32ms. Lenis still powers smooth anchor/TOC jumps.
  const LARGE_VIEWPORT_QUERY = '(min-width: 2200px)'

  const isHighResViewport = largeMedia => {
    if (largeMedia && largeMedia.matches) return true
    const width = typeof window.innerWidth === 'number' ? window.innerWidth : 0
    const dpr = typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1
    return width * dpr >= 2400
  }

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

  const largeViewport = typeof window.matchMedia === 'function'
    ? window.matchMedia(LARGE_VIEWPORT_QUERY)
    : null

  window.lenis = new Lenis({
    lerp: WHEEL_LERP,
    smoothWheel: !isHighResViewport(largeViewport),
    // Core page navigation remains interpolated; CSS still reduces decoration.
    respectReducedMotion: false,
    prevent: node => node.closest('.toc-sidebar') != null,
  })

  const syncWheelMode = () => {
    window.lenis.options.smoothWheel = !isHighResViewport(largeViewport)
  }

  if (largeViewport) {
    if (typeof largeViewport.addEventListener === 'function') {
      largeViewport.addEventListener('change', syncWheelMode)
    } else if (typeof largeViewport.addListener === 'function') {
      largeViewport.addListener(syncWheelMode)
    }
  }
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('resize', syncWheelMode, { passive: true })
  }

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
