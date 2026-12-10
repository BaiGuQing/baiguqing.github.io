;(() => {
  // 1. Color scheme toggle (auto -> light -> dark)
  const schemeBtn = document.getElementById('theme-scheme-btn')
  const schemeIcon = document.getElementById('theme-scheme-icon')
  const SCHEMES = ['auto', 'light', 'dark']
  const SCHEME_ICONS = {
    auto: 'bi bi-circle-half',
    light: 'bi bi-sun',
    dark: 'bi bi-moon-stars',
  }
  const SCHEME_TITLES = {
    auto: '主题：跟随系统（点击切换）',
    light: '主题：温润浅色（点击切换）',
    dark: '主题：炭墨深色（点击切换）',
  }

  const applyScheme = mode => {
    const valid = SCHEMES.includes(mode) ? mode : 'auto'
    document.body.dataset.colorScheme = valid
    try {
      localStorage.setItem('color-scheme', valid)
    } catch {}
    if (schemeIcon) schemeIcon.className = SCHEME_ICONS[valid]
    if (schemeBtn) schemeBtn.title = SCHEME_TITLES[valid]
  }

  applyScheme(document.body.dataset.colorScheme || 'auto')

  schemeBtn?.addEventListener('click', () => {
    const cur = document.body.dataset.colorScheme || 'auto'
    const next = SCHEMES[(SCHEMES.indexOf(cur) + 1) % SCHEMES.length]
    applyScheme(next)
  })

  // 2. Mobile navigation drawer
  const menuBtn = document.getElementById('nav-menu-btn')
  const siteHeader = document.getElementById('site-header')
  const setMenuOpen = open => {
    document.body.classList.toggle('nav-open', open)
    menuBtn?.setAttribute('aria-expanded', String(open))
  }
  menuBtn?.addEventListener('click', e => {
    e.stopPropagation()
    setMenuOpen(!document.body.classList.contains('nav-open'))
  })
  document.addEventListener('click', e => {
    if (document.body.classList.contains('nav-open') && siteHeader && !siteHeader.contains(e.target)) {
      setMenuOpen(false)
    }
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) setMenuOpen(false)
  })

  // 3. Floating dock (Back-to-top + mobile TOC button) & reading progress bar
  const dock = document.createElement('div')
  dock.className = 'floating-dock'

  const backTopBtn = document.createElement('button')
  backTopBtn.type = 'button'
  backTopBtn.className = 'floating-btn is-hidden'
  backTopBtn.setAttribute('aria-label', '回到顶部')
  backTopBtn.title = '回到顶部'
  backTopBtn.innerHTML = '<i class="bi bi-arrow-up" aria-hidden="true"></i>'
  backTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  })

  const postContent = document.querySelector('article.post .post-content')
  let progressFill = null
  if (postContent) {
    const bar = document.createElement('div')
    bar.className = 'reading-progress-bar'
    bar.setAttribute('aria-hidden', 'true')
    bar.innerHTML = '<div class="reading-progress-fill"></div>'
    progressFill = bar.firstElementChild
    document.body.appendChild(bar)
  }

  // 4. Collapsible multi-level TOC outline on articles
  if (document.body.dataset.toc === 'true' && postContent) {
    const maxDepth = Math.min(Math.max(parseInt(document.body.dataset.tocMaxDepth || '6', 10) || 6, 1), 6)
    const selector = Array.from({ length: maxDepth }, (_, idx) => `h${idx + 1}`).join(',')
    const headings = Array.from(postContent.querySelectorAll(selector))

    const source = headings
      .map(heading => {
        const headerlink = heading.querySelector('.headerlink')
        const clone = heading.cloneNode(true)
        clone.querySelectorAll('.headerlink').forEach(el => el.remove())
        const text = clone.textContent.trim()
        const href = headerlink?.getAttribute('href') || (heading.id ? `#${heading.id}` : null)
        return { text, href, level: parseInt(heading.tagName.slice(1), 10) }
      })
      .filter(item => item.href && item.text)

    if (source.length) {
      const rootNodes = []
      const stack = []
      source.forEach(entry => {
        const node = Object.assign({}, entry, { children: [] })
        while (stack.length && stack[stack.length - 1].level >= node.level) stack.pop()
        if (stack.length) stack[stack.length - 1].children.push(node)
        else rootNodes.push(node)
        stack.push(node)
      })

      const backdrop = document.createElement('div')
      backdrop.className = 'toc-backdrop'

      const sidebar = document.createElement('aside')
      sidebar.className = 'toc-sidebar'
      sidebar.setAttribute('aria-label', '文章目录')

      const header = document.createElement('div')
      header.className = 'toc-header'
      header.innerHTML =
        '<span>目录</span>' +
        '<div class="toc-header-actions">' +
        '<button type="button" class="toc-icon-btn" data-toc-toggle-all aria-label="全部折叠" title="全部折叠"><i class="bi bi-arrows-collapse"></i></button>' +
        '<button type="button" class="toc-icon-btn toc-close" aria-label="关闭目录"><i class="bi bi-x-lg"></i></button>' +
        '</div>'
      sidebar.appendChild(header)

      const body = document.createElement('div')
      body.className = 'toc-body'

      const buildList = (nodes, isRoot) => {
        const ul = document.createElement('ul')
        ul.className = isRoot ? 'toc-list' : 'toc-sublist'
        nodes.forEach(node => {
          const li = document.createElement('li')
          li.className = 'toc-item'
          const hasChildren = node.children.length > 0

          const row = document.createElement('div')
          row.className = 'toc-row'

          if (hasChildren) {
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'toc-fold-btn'
            btn.setAttribute('aria-expanded', 'true')
            btn.setAttribute('aria-label', `折叠 ${node.text}`)
            btn.innerHTML = '<i class="bi bi-chevron-down" aria-hidden="true"></i>'
            btn.addEventListener('click', e => {
              e.stopPropagation()
              const collapsed = li.classList.toggle('is-collapsed')
              btn.setAttribute('aria-expanded', String(!collapsed))
              syncToggleAll()
            })
            row.appendChild(btn)
          } else {
            const spacer = document.createElement('span')
            spacer.className = 'toc-fold-spacer'
            spacer.setAttribute('aria-hidden', 'true')
            row.appendChild(spacer)
          }

          const a = document.createElement('a')
          a.className = 'toc-link'
          a.href = node.href
          a.textContent = node.text
          a.title = node.text
          row.appendChild(a)
          li.appendChild(row)

          if (hasChildren) {
            const wrap = document.createElement('div')
            wrap.className = 'toc-sublist-wrap'
            wrap.appendChild(buildList(node.children, false))
            li.appendChild(wrap)
          }
          ul.appendChild(li)
        })
        return ul
      }

      body.appendChild(buildList(rootNodes, true))
      sidebar.appendChild(body)
      document.body.appendChild(backdrop)
      document.body.appendChild(sidebar)

      const toggleAllBtn = header.querySelector('[data-toc-toggle-all]')
      const foldableItems = Array.from(sidebar.querySelectorAll('.toc-item')).filter(li =>
        li.querySelector(':scope > .toc-sublist-wrap'),
      )

      const syncToggleAll = () => {
        if (!toggleAllBtn) return
        if (!foldableItems.length) {
          toggleAllBtn.style.display = 'none'
          return
        }
        const allCollapsed = foldableItems.every(li => li.classList.contains('is-collapsed'))
        toggleAllBtn.title = allCollapsed ? '全部展开' : '全部折叠'
        toggleAllBtn.setAttribute('aria-label', toggleAllBtn.title)
        const icon = toggleAllBtn.querySelector('i')
        if (icon) icon.className = allCollapsed ? 'bi bi-arrows-expand' : 'bi bi-arrows-collapse'
      }
      syncToggleAll()

      toggleAllBtn?.addEventListener('click', () => {
        const shouldCollapse = !foldableItems.every(li => li.classList.contains('is-collapsed'))
        foldableItems.forEach(li => {
          li.classList.toggle('is-collapsed', shouldCollapse)
          const btn = li.querySelector(':scope > .toc-row > .toc-fold-btn')
          if (btn) btn.setAttribute('aria-expanded', String(!shouldCollapse))
        })
        syncToggleAll()
      })

      const openToc = () => {
        sidebar.classList.add('is-open')
        backdrop.classList.add('is-open')
      }
      const closeToc = () => {
        sidebar.classList.remove('is-open')
        backdrop.classList.remove('is-open')
      }

      const tocFab = document.createElement('button')
      tocFab.type = 'button'
      tocFab.className = 'floating-btn toc-mobile-fab'
      tocFab.setAttribute('aria-label', '打开文章目录')
      tocFab.title = '文章目录'
      tocFab.innerHTML = '<i class="bi bi-list-ul" aria-hidden="true"></i>'
      tocFab.addEventListener('click', openToc)
      dock.appendChild(tocFab)

      header.querySelector('.toc-close')?.addEventListener('click', closeToc)
      backdrop.addEventListener('click', closeToc)
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && sidebar.classList.contains('is-open')) closeToc()
      })

      const tocLinks = Array.from(sidebar.querySelectorAll('.toc-link'))
      tocLinks.forEach(link => {
        link.addEventListener('click', () => {
          if (window.innerWidth < 1380) closeToc()
        })
      })

      const linkById = new Map()
      tocLinks.forEach(link => {
        const hash = link.getAttribute('href')
        if (hash && hash.startsWith('#')) {
          linkById.set(decodeURIComponent(hash.slice(1)), link)
        }
      })

      const setActiveLink = id => {
        tocLinks.forEach(l => l.classList.remove('is-active'))
        const active = linkById.get(id)
        if (!active) return
        active.classList.add('is-active')
        // Auto-expand ancestor branches if active heading is inside a collapsed section
        let parentItem = active.closest('.toc-item')?.parentElement?.closest('.toc-item')
        while (parentItem) {
          if (parentItem.classList.contains('is-collapsed')) {
            parentItem.classList.remove('is-collapsed')
            const btn = parentItem.querySelector(':scope > .toc-row > .toc-fold-btn')
            if (btn) btn.setAttribute('aria-expanded', 'true')
          }
          parentItem = parentItem.parentElement?.closest('.toc-item')
        }
        syncToggleAll()
      }

      if (typeof IntersectionObserver === 'function') {
        const io = new IntersectionObserver(
          entries => {
            const visible = entries.filter(e => e.isIntersecting)
            if (visible.length) {
              setActiveLink(visible[0].target.id)
            }
          },
          { rootMargin: '-70px 0px -70% 0px', threshold: 0 },
        )
        headings.forEach(h => {
          if (h.id) io.observe(h)
        })
      }
    }
  }

  dock.appendChild(backTopBtn)
  document.body.appendChild(dock)

  // Scroll progress & back-to-top visibility (passive rAF-throttled)
  let ticking = false
  let cachedMaxScroll = 1
  const measureMax = () => {
    cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
  }
  const updateScroll = () => {
    ticking = false
    const top = window.scrollY || 0
    if (progressFill) {
      const ratio = Math.min(1, Math.max(0, top / cachedMaxScroll))
      progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`
    }
    backTopBtn.classList.toggle('is-hidden', top < 360)
  }
  measureMax()
  window.addEventListener('resize', () => { measureMax(); updateScroll() }, { passive: true })
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true
      requestAnimationFrame(updateScroll)
    }
  }, { passive: true })
  updateScroll()
})()
