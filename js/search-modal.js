// Instant Ctrl+K / Cmd+K Glassmorphism Search Modal (lazy-loads Pagefind on first open)
;(() => {
  'use strict'

  const root = (document.body.dataset.configRoot || '/').replace(/\/?$/, '/')
  let modalEl = null
  let pagefindReady = false
  let loadingPromise = null
  let lastFocusedEl = null

  function loadAssetOnce(tag, attrs) {
    return new Promise((resolve, reject) => {
      const selector =
        tag === 'script'
          ? `script[src="${attrs.src}"]`
          : `link[href="${attrs.href}"]`
      const existing = document.querySelector(selector)
      if (existing) {
        if (tag === 'link' || window.PagefindUI) {
          resolve()
          return
        }
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener('error', reject, { once: true })
        return
      }
      const el = document.createElement(tag)
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
      el.onload = () => resolve()
      el.onerror = reject
      document.head.appendChild(el)
    })
  }

  function ensurePagefindAssets() {
    if (window.PagefindUI) return Promise.resolve()
    if (loadingPromise) return loadingPromise

    loadingPromise = Promise.all([
      loadAssetOnce('link', {
        rel: 'stylesheet',
        href: root + 'pagefind/pagefind-ui.css',
      }),
      loadAssetOnce('script', {
        src: root + 'pagefind/pagefind-ui.js',
      }),
    ]).catch(err => {
      loadingPromise = null
      throw err
    })

    return loadingPromise
  }

  function buildModal() {
    if (modalEl) return modalEl

    modalEl = document.createElement('div')
    modalEl.className = 'search-modal-backdrop'
    modalEl.id = 'site-search-modal'
    modalEl.setAttribute('role', 'dialog')
    modalEl.setAttribute('aria-modal', 'true')
    modalEl.setAttribute('aria-label', '站内搜索')
    modalEl.hidden = true

    modalEl.innerHTML = `
      <div class="search-modal-panel" data-lenis-prevent>
        <div class="search-modal-header">
          <span class="search-modal-title">
            <i class="bi bi-search" aria-hidden="true"></i>
            <span>站内搜索</span>
          </span>
          <div class="search-modal-actions">
            <a class="search-modal-fullpage" href="${root}search/">独立搜索页</a>
            <button type="button" class="search-modal-close" aria-label="关闭搜索弹窗">
              <kbd>ESC</kbd>
            </button>
          </div>
        </div>
        <div class="search-modal-body">
          <div id="search-modal-mount" class="search-ui-theme">
            <p class="search-modal-loading">正在加载搜索索引…</p>
          </div>
        </div>
      </div>
    `

    modalEl.addEventListener('click', e => {
      if (e.target === modalEl) closeModal()
    })

    modalEl
      .querySelector('.search-modal-close')
      .addEventListener('click', closeModal)

    document.body.appendChild(modalEl)
    return modalEl
  }

  function focusSearchInput() {
    if (!modalEl) return
    const input = modalEl.querySelector('.pagefind-ui__search-input')
    if (input) {
      input.focus()
      input.select()
    }
  }

  async function openModal() {
    // If already on dedicated /search/ page, simply focus its input
    const dedicatedInput = document.querySelector('#search .pagefind-ui__search-input')
    if (dedicatedInput) {
      dedicatedInput.focus()
      dedicatedInput.select()
      return
    }

    lastFocusedEl = document.activeElement
    const el = buildModal()
    el.hidden = false
    requestAnimationFrame(() => {
      el.classList.add('is-open')
    })
    document.body.classList.add('search-modal-open')
    if (window.lenis && typeof window.lenis.stop === 'function') {
      window.lenis.stop()
    }

    if (!pagefindReady) {
      const mount = el.querySelector('#search-modal-mount')
      try {
        await ensurePagefindAssets()
        mount.innerHTML = ''
        new window.PagefindUI({
          element: '#search-modal-mount',
          showSubResults: true,
          bundlePath: root + 'pagefind/',
          translations: {
            placeholder: '搜索文章标题、逆向笔记、汇编指令、CTF WP…',
            clear_search: '清空',
            zero_results: '未找到与 “[SEARCH_TERM]” 相关的文章',
          },
        })
        pagefindReady = true
      } catch (err) {
        mount.innerHTML = `<p class="search-modal-error">搜索索引尚未生成或加载失败，可前往 <a href="${root}search/">搜索页</a> 重试（本地请执行 <code>npm run build</code>）。</p>`
      }
    }

    setTimeout(focusSearchInput, 40)
  }

  function closeModal() {
    if (!modalEl || modalEl.hidden) return
    modalEl.classList.remove('is-open')
    document.body.classList.remove('search-modal-open')
    if (window.lenis && typeof window.lenis.start === 'function') {
      window.lenis.start()
    }
    setTimeout(() => {
      if (modalEl && !modalEl.classList.contains('is-open')) {
        modalEl.hidden = true
      }
    }, 220)
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus({ preventScroll: true })
    }
  }

  // Intercept navbar search button left-clicks
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-search-modal-trigger]')
    if (!trigger) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return
    }
    e.preventDefault()
    // Close mobile nav if open
    document.body.classList.remove('nav-open')
    openModal()
  })

  // Global keyboard shortcuts: Ctrl+K / Cmd+K, or '/' outside inputs, ESC to close
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (modalEl && !modalEl.hidden && modalEl.classList.contains('is-open')) {
        closeModal()
      } else {
        openModal()
      }
      return
    }

    if (e.key === 'Escape' && modalEl && !modalEl.hidden) {
      e.preventDefault()
      closeModal()
      return
    }

    const tag = (e.target && e.target.tagName) || ''
    const isEditable =
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (e.target && e.target.isContentEditable)
    if (e.key === '/' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      openModal()
    }
  })
})()
