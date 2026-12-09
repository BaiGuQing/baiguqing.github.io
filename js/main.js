;(() => {
  var navEl = document.getElementById('theme-nav')
  var navToggleEl = document.getElementById('theme-nav-toggle')

  const setNavOpen = open => {
    if (open && window.innerWidth <= 600) {
      const itemsEl = document.querySelector('#theme-nav .nav-items')
      document.body.style.setProperty(
        '--open-height',
        48 + (itemsEl ? itemsEl.clientHeight : 0) + 'px',
      )
      document.body.classList.add('nav-open')
    } else {
      document.body.style.removeProperty('--open-height')
      document.body.classList.remove('nav-open')
    }
    navToggleEl?.setAttribute(
      'aria-expanded',
      String(document.body.classList.contains('nav-open')),
    )
  }

  navToggleEl?.addEventListener('click', e => {
    e.stopPropagation()
    setNavOpen(!document.body.classList.contains('nav-open'))
  })

  // Close mobile nav when clicking outside or pressing Escape
  document.addEventListener('click', e => {
    if (
      document.body.classList.contains('nav-open') &&
      navEl &&
      !navEl.contains(e.target)
    ) {
      setNavOpen(false)
    }
  })

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
      setNavOpen(false)
    }
  })

  window.addEventListener('resize', () => {
    if (document.body.classList.contains('nav-open')) {
      const itemsEl = document.querySelector('#theme-nav .nav-items')
      document.body.style.setProperty(
        '--open-height',
        48 + (itemsEl ? itemsEl.clientHeight : 0) + 'px',
      )
    }
    if (window.innerWidth > 600) {
      setNavOpen(false)
    }
  })

  const syncColorSchemeToggles = value => {
    document.querySelectorAll('.color-scheme-toggle input').forEach(option => {
      option.checked = option.value == value
    })
  }

  if (document.querySelector('.color-scheme-toggle')) {
    syncColorSchemeToggles(document.body.dataset.colorScheme)
    document.querySelectorAll('.color-scheme-toggle input').forEach(option => {
      option.addEventListener('change', ev => {
        var value = ev.target.value
        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (reduceMotion) {
          ThemeCupertino.ColorScheme.set(value)
        } else {
          document.body.classList.add('theme-switching')
          ThemeCupertino.ColorScheme.set(value)
          setTimeout(() => document.body.classList.remove('theme-switching'), 480)
        }
        syncColorSchemeToggles(value)
      })
    })
  }

  if (document.body.attributes['data-rainbow-banner']) {
    var shown = false
    switch (document.body.attributes['data-rainbow-banner-shown'].value) {
      case 'always':
        shown = true
        break
      case 'auto':
        shown =
          new Date().getMonth() + 1 ==
          parseInt(
            document.body.attributes['data-rainbow-banner-month'].value,
            10,
          )
        break
      default:
        break
    }
    if (shown) {
      var banner = document.createElement('div')

      banner.style.setProperty(
        '--gradient',
        `linear-gradient(90deg, ${document.body.attributes['data-rainbow-banner-colors'].value})`,
      )
      banner.classList.add('rainbow-banner')

      navEl.after(banner)
    }
  }

  // Floating Dock (Back-to-top with progress ring + responsive TOC trigger)
  const dock = document.createElement('div')
  dock.className = 'floating-dock'

  const circumference = 2 * Math.PI * 20
  const backTopBtn = document.createElement('button')
  backTopBtn.type = 'button'
  backTopBtn.className = 'floating-dock-btn back-to-top-fab is-hidden'
  backTopBtn.setAttribute('aria-label', '回到顶部')
  backTopBtn.title = '回到顶部'
  backTopBtn.innerHTML =
    `<svg class="progress-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${circumference.toFixed(2)}"/></svg>` +
    '<i class="bi bi-arrow-up" aria-hidden="true"></i>'
  const ringCircle = backTopBtn.querySelector('circle')

  backTopBtn.addEventListener('click', () => {
    if (typeof window.themeSmoothScrollTo === 'function') {
      window.themeSmoothScrollTo(0)
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  })

  const tocContent = document.querySelector('article.post .content')
  let progressFill = null

  if (tocContent) {
    const bar = document.createElement('div')
    bar.className = 'reading-progress-bar'
    bar.setAttribute('aria-hidden', 'true')
    bar.innerHTML = '<div class="reading-progress-fill"></div>'
    progressFill = bar.firstElementChild
    document.body.appendChild(bar)
  }

  if (document.body.attributes['data-toc'] && tocContent) {
    const configuredMaxDepth = parseInt(
      document.body.attributes['data-toc-max-depth']?.value || '6',
      10,
    )
    const maxDepth = Number.isInteger(configuredMaxDepth)
      ? Math.min(Math.max(configuredMaxDepth, 1), 6)
      : 6

    var headingSelector = ''
    for (var i = 1; i <= maxDepth; i++) {
      headingSelector += 'h' + i + ','
    }
    headingSelector = headingSelector.slice(0, -1)
    const headings = Array.from(tocContent.querySelectorAll(headingSelector))

    var source = headings
      .map(heading => {
        const headerlink = heading.querySelector('.headerlink')
        const label = heading.cloneNode(true)
        label.querySelectorAll('.headerlink, .fold-toggle').forEach(el => el.remove())

        return {
          html: label.innerHTML.trim(),
          text: label.textContent.trim(),
          href: headerlink?.getAttribute('href') || null,
          level: parseInt(heading.tagName.substring(1), 10),
        }
      })
      .filter(heading => heading.href && heading.text)

    if (source.length) {
      // Build hierarchical TOC tree from flat heading list
      const rootNodes = []
      const stack = []
      source.forEach(entry => {
        const node = Object.assign({}, entry, { children: [] })
        while (stack.length && stack[stack.length - 1].level >= node.level) {
          stack.pop()
        }
        if (stack.length) {
          stack[stack.length - 1].children.push(node)
        } else {
          rootNodes.push(node)
        }
        stack.push(node)
      })

      const tocBackdrop = document.createElement('div')
      tocBackdrop.className = 'toc-backdrop'

      const tocContainer = document.createElement('aside')
      tocContainer.classList.add('toc-sidebar')
      tocContainer.setAttribute('aria-label', '文章目录')
      const toc = document.createElement('div')
      toc.classList.add('toc')

      const tocHeader = document.createElement('div')
      tocHeader.className = 'toc-header'
      const tocTitle = document.createElement('div')
      tocTitle.classList.add('toc-title')
      tocTitle.innerHTML = '<i class="bi bi-list-nested" aria-hidden="true"></i><span>目录</span>'

      const tocHeaderActions = document.createElement('div')
      tocHeaderActions.className = 'toc-header-actions'

      const hasNested = source.some((_, idx) => idx > 0 && source[idx].level > source[idx - 1].level)
      let tocToggleAll = null
      if (hasNested) {
        tocToggleAll = document.createElement('button')
        tocToggleAll.type = 'button'
        tocToggleAll.className = 'toc-toggle-all'
        tocToggleAll.setAttribute('aria-label', '折叠全部层级')
        tocToggleAll.setAttribute('aria-pressed', 'false')
        tocToggleAll.title = '折叠全部层级'
        tocToggleAll.innerHTML = '<i class="bi bi-arrows-collapse" aria-hidden="true"></i>'
        tocHeaderActions.appendChild(tocToggleAll)
      }

      const tocClose = document.createElement('button')
      tocClose.type = 'button'
      tocClose.className = 'toc-close'
      tocClose.setAttribute('aria-label', '关闭目录')
      tocClose.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>'
      tocHeaderActions.appendChild(tocClose)

      tocHeader.appendChild(tocTitle)
      tocHeader.appendChild(tocHeaderActions)
      toc.appendChild(tocHeader)

      const renderNodes = (nodes, depth) => {
        const ul = document.createElement('ul')
        ul.className = depth === 0 ? 'toc-list' : 'toc-sublist'
        nodes.forEach(node => {
          const li = document.createElement('li')
          li.className = 'toc-item'
          li.setAttribute('data-level', String(node.level))

          const row = document.createElement('div')
          row.className = 'toc-row'

          if (node.children.length) {
            li.classList.add('has-children')
            const foldBtn = document.createElement('button')
            foldBtn.type = 'button'
            foldBtn.className = 'toc-fold-btn'
            foldBtn.setAttribute('aria-label', '折叠或展开子标题')
            foldBtn.setAttribute('aria-expanded', 'true')
            foldBtn.innerHTML = '<i class="bi bi-chevron-down" aria-hidden="true"></i>'
            foldBtn.addEventListener('click', e => {
              e.stopPropagation()
              const collapsed = li.classList.toggle('is-collapsed')
              foldBtn.setAttribute('aria-expanded', String(!collapsed))
            })
            row.appendChild(foldBtn)
          } else {
            const spacer = document.createElement('span')
            spacer.className = 'toc-fold-spacer'
            spacer.setAttribute('aria-hidden', 'true')
            row.appendChild(spacer)
          }

          const link = document.createElement('a')
          link.href = node.href
          link.innerHTML = node.html
          row.appendChild(link)
          li.appendChild(row)

          if (node.children.length) {
            const subWrap = document.createElement('div')
            subWrap.className = 'toc-sublist-wrap'
            subWrap.appendChild(renderNodes(node.children, depth + 1))
            li.appendChild(subWrap)
          }

          ul.appendChild(li)
        })
        return ul
      }

      toc.appendChild(renderNodes(rootNodes, 0))

      if (tocToggleAll) {
        tocToggleAll.addEventListener('click', () => {
          const parents = Array.from(toc.querySelectorAll('.toc-item.has-children'))
          const shouldCollapse = tocToggleAll.getAttribute('aria-pressed') !== 'true'
          parents.forEach(item => {
            item.classList.toggle('is-collapsed', shouldCollapse)
            const btn = item.querySelector(':scope > .toc-row > .toc-fold-btn')
            if (btn) btn.setAttribute('aria-expanded', String(!shouldCollapse))
          })
          tocToggleAll.setAttribute('aria-pressed', String(shouldCollapse))
          tocToggleAll.title = shouldCollapse ? '展开全部层级' : '折叠全部层级'
          tocToggleAll.setAttribute('aria-label', tocToggleAll.title)
          tocToggleAll.innerHTML = shouldCollapse
            ? '<i class="bi bi-arrows-expand" aria-hidden="true"></i>'
            : '<i class="bi bi-arrows-collapse" aria-hidden="true"></i>'
        })
      }

      tocContainer.appendChild(toc)

      const tocFab = document.createElement('button')
      tocFab.type = 'button'
      tocFab.className = 'floating-dock-btn toc-fab'
      tocFab.setAttribute('aria-label', '打开文章目录')
      tocFab.setAttribute('aria-expanded', 'false')
      tocFab.title = '文章目录'
      tocFab.innerHTML = '<i class="bi bi-list-ul" aria-hidden="true"></i>'

      const setTocDrawerOpen = open => {
        const shouldOpen = Boolean(open) && window.innerWidth < 1120
        tocContainer.classList.toggle('is-open', shouldOpen)
        tocBackdrop.classList.toggle('is-open', shouldOpen)
        tocFab.classList.toggle('is-active', shouldOpen)
        tocFab.setAttribute('aria-expanded', String(shouldOpen))
      }

      tocFab.addEventListener('click', () => {
        setTocDrawerOpen(!tocContainer.classList.contains('is-open'))
      })
      tocClose.addEventListener('click', () => setTocDrawerOpen(false))
      tocBackdrop.addEventListener('click', () => setTocDrawerOpen(false))
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && tocContainer.classList.contains('is-open')) {
          setTocDrawerOpen(false)
        }
      })
      window.addEventListener('resize', () => {
        if (window.innerWidth >= 1120 && tocContainer.classList.contains('is-open')) {
          setTocDrawerOpen(false)
        }
      })

      dock.appendChild(tocFab)
      document.body.appendChild(tocBackdrop)
      document.body.appendChild(tocContainer)

      let isTocScrolling = false
      let tocScrollTimeout = null

      const setActiveLink = activeLink => {
        toc.querySelectorAll('a').forEach(a => a.classList.remove('active'))
        if (activeLink) {
          activeLink.classList.add('active')
          // Keep active TOC item visible inside scrollable sidebar
          const cRect = tocContainer.getBoundingClientRect()
          const lRect = activeLink.getBoundingClientRect()
          if (lRect.top < cRect.top + 48 || lRect.bottom > cRect.bottom - 24) {
            tocContainer.scrollTo({
              top: activeLink.offsetTop - tocContainer.clientHeight * 0.35,
              behavior: 'smooth',
            })
          }
        }
      }

      const observer = new IntersectionObserver(
        entries => {
          if (isTocScrolling) return

          entries.forEach(entry => {
            const id = entry.target.getAttribute('id')
            if (id && entry.isIntersecting) {
              const tocLink = toc.querySelector(`a[href="#${CSS.escape(id)}"]`)
              if (tocLink) {
                setActiveLink(tocLink)
              }
            }
          })
        },
        {
          rootMargin: '-18% 0px -70% 0px',
        },
      )

      headings.forEach(heading => {
        if (heading.id) {
          observer.observe(heading)
        }
      })

      toc.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', e => {
          e.preventDefault()

          setActiveLink(link)
          setTocDrawerOpen(false)

          const targetId = decodeURIComponent(link.getAttribute('href').substring(1))
          const targetElement = document.getElementById(targetId)
          if (targetElement) {
            isTocScrolling = true
            clearTimeout(tocScrollTimeout)

            const offset = Math.min(120, window.innerHeight * 0.16)
            const targetPosition =
              targetElement.getBoundingClientRect().top + window.scrollY - offset
            const targetHash = link.getAttribute('href')

            if (window.location.hash !== targetHash) {
              window.history.pushState(null, '', targetHash)
            }

            if (typeof window.themeSmoothScrollTo === 'function') {
              window.themeSmoothScrollTo(targetPosition)
            } else {
              window.scrollTo({
                top: targetPosition,
                behavior: 'smooth',
              })
            }

            const unlockObserver = () => {
              isTocScrolling = false
              clearTimeout(tocScrollTimeout)
              window.removeEventListener('scrollend', unlockObserver)
              const hadTabIndex = targetElement.hasAttribute('tabindex')
              if (!hadTabIndex) {
                targetElement.setAttribute('tabindex', '-1')
                targetElement.addEventListener(
                  'blur',
                  () => {
                    targetElement.removeAttribute('tabindex')
                  },
                  { once: true },
                )
              }
              targetElement.focus({ preventScroll: true })
            }
            window.addEventListener('scrollend', unlockObserver)
            tocScrollTimeout = setTimeout(unlockObserver, 1500)
          }
        })
      })
    }
  }

  dock.appendChild(backTopBtn)
  document.body.appendChild(dock)

  // Scroll progress & back-to-top visibility updater (rAF-throttled + cached scrollHeight)
  let progressTicking = false
  let cachedMaxScroll = 1

  const measureMaxScroll = () => {
    cachedMaxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    )
  }

  let lastRingOffset = -1

  const updateScrollProgress = () => {
    progressTicking = false
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0
    const ratio = Math.min(1, Math.max(0, scrollTop / cachedMaxScroll))

    if (progressFill) {
      progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`
    }
    if (ringCircle) {
      const offset = Math.round(circumference * (1 - ratio))
      if (offset !== lastRingOffset) {
        lastRingOffset = offset
        ringCircle.style.strokeDashoffset = String(offset)
      }
    }
    backTopBtn.classList.toggle('is-hidden', scrollTop < 320)
  }

  measureMaxScroll()
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      measureMaxScroll()
      updateScrollProgress()
    })
    ro.observe(document.documentElement)
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!progressTicking) {
        progressTicking = true
        requestAnimationFrame(updateScrollProgress)
      }
    },
    { passive: true },
  )
  window.addEventListener(
    'resize',
    () => {
      measureMaxScroll()
      updateScrollProgress()
    },
    { passive: true },
  )
  updateScrollProgress()

  const heroEl = document.querySelector('.hero.exit-while-scroll')
  if (heroEl) {
    const updateHeroHeight = () => {
      heroEl.style.setProperty('--current-hero-height', heroEl.clientHeight)
    }

    updateHeroHeight()
    window.addEventListener('resize', updateHeroHeight)
  }

  // Fallback hover link prefetcher for browsers without Speculation Rules
  if (!(HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules'))) {
    const prefetched = new Set()
    let hoverTimer = null

    const queuePrefetch = anchor => {
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) return
      let url
      try {
        url = new URL(anchor.href, window.location.href)
      } catch (e) {
        return
      }
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
      if (prefetched.has(url.href)) return

      hoverTimer = setTimeout(() => {
        prefetched.add(url.href)
        const link = document.createElement('link')
        link.rel = 'prefetch'
        link.as = 'document'
        link.href = url.href
        document.head.appendChild(link)
      }, 65)
    }

    document.addEventListener('pointerover', e => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null
      if (a) queuePrefetch(a)
    }, { passive: true })

    document.addEventListener('pointerout', () => {
      if (hoverTimer) {
        clearTimeout(hoverTimer)
        hoverTimer = null
      }
    }, { passive: true })
  }
})()
