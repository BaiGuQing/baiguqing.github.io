/**
 * Inspired by [ScrollReveal](https://scrollrevealjs.org/).
 */
ThemeCupertino['ScrollReveal'] = new (class {
  constructor() {
    const canDisappear = () => document.body.dataset.scrollRevealDisappear === 'true'

    // Promote a card to its own layer only while it transitions; never toggle
    // classes on <body> (which triggers full-document style recalculation).
    const RELEASE_AFTER_TRANSITION = 900 // 0.8s transition + margin
    const releaseTimers = new WeakMap()
    const promote = (target, delayMs) => {
      target.style.willChange = 'opacity, transform'
      const existing = releaseTimers.get(target)
      if (existing) clearTimeout(existing)
      releaseTimers.set(
        target,
        setTimeout(() => {
          target.style.willChange = ''
          releaseTimers.delete(target)
        }, delayMs + RELEASE_AFTER_TRANSITION),
      )
    }

    this.observer = new IntersectionObserver(entries => {
      let batchIndex = 0
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const step = Math.min(batchIndex++, 6)
          const delay = step * 80
          entry.target.style.transitionDelay = delay + 'ms'
          promote(entry.target, delay)
          entry.target.classList.add('scroll-reveal-show')
          if (!canDisappear()) {
            this.observer.unobserve(entry.target)
          }
        } else if (canDisappear()) {
          entry.target.style.transitionDelay = '0ms'
          promote(entry.target, 0)
          entry.target.classList.remove('scroll-reveal-show')
        }
      })
    })

    document
      .querySelectorAll(document.body.dataset.scrollRevealQuery)
      .forEach(el => {
        el.classList.add('scroll-reveal')
        this.observer.observe(el)
      })
  }

  /**
   * Add a element other than `.scroll-reveal` to observe.
   * @param {Element} el The element to scroll reveal.
   */
  observe(el) {
    this.observer.observe(el)
  }
})()
