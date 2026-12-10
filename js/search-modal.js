;(() => {
  const triggers = Array.from(document.querySelectorAll('[data-search-modal-trigger]'))
  const configRoot = (document.body?.dataset?.configRoot || '/').replace(/\/?$/, '/')

  let backdrop = null
  let input = null
  let resultsBox = null
  let pagefind = null
  let selectedIndex = -1

  const ensureModal = () => {
    if (backdrop) return
    backdrop = document.createElement('div')
    backdrop.className = 'search-modal-backdrop'
    backdrop.hidden = true
    backdrop.innerHTML =
      '<div class="search-modal-dialog" role="dialog" aria-modal="true" aria-label="站内搜索">' +
      '<div class="search-modal-header">' +
      '<i class="bi bi-search" aria-hidden="true"></i>' +
      '<input type="search" class="search-modal-input" placeholder="搜索文章标题、关键词或代码…" autocomplete="off">' +
      '<button type="button" class="search-modal-close">ESC</button>' +
      '</div>' +
      '<div class="search-modal-results"><div class="search-modal-hint">输入关键词开始检索（支持 ↑↓ 选择、Enter 跳转）</div></div>' +
      '</div>'
    document.body.appendChild(backdrop)

    input = backdrop.querySelector('.search-modal-input')
    resultsBox = backdrop.querySelector('.search-modal-results')

    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal()
    })
    backdrop.querySelector('.search-modal-close')?.addEventListener('click', closeModal)

    let timer = null
    input?.addEventListener('input', () => {
      clearTimeout(timer)
      timer = setTimeout(() => runSearch(input.value), 120)
    })

    input?.addEventListener('keydown', e => {
      const items = Array.from(resultsBox.querySelectorAll('.search-result-item'))
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault()
        selectedIndex = (selectedIndex + 1) % items.length
        syncSelection(items)
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault()
        selectedIndex = (selectedIndex - 1 + items.length) % items.length
        syncSelection(items)
      } else if (e.key === 'Enter' && selectedIndex >= 0 && items[selectedIndex]) {
        e.preventDefault()
        window.location.href = items[selectedIndex].href
      }
    })
  }

  const syncSelection = items => {
    items.forEach((el, idx) => {
      el.classList.toggle('is-selected', idx === selectedIndex)
      if (idx === selectedIndex) el.scrollIntoView({ block: 'nearest' })
    })
  }

  const loadPagefind = async () => {
    if (pagefind) return pagefind
    try {
      pagefind = await import(`${configRoot}pagefind/pagefind.js`)
      await pagefind.init()
      return pagefind
    } catch {
      return null
    }
  }

  const runSearch = async rawQuery => {
    const q = String(rawQuery || '').trim()
    selectedIndex = -1
    if (!q) {
      resultsBox.innerHTML = '<div class="search-modal-hint">输入关键词开始检索（支持 ↑↓ 选择、Enter 跳转）</div>'
      return
    }
    const pf = await loadPagefind()
    if (!pf) {
      resultsBox.innerHTML = '<div class="search-modal-empty">搜索索引暂不可用，请先运行 Pagefind 构建索引。</div>'
      return
    }
    const res = await pf.search(q)
    const slice = res.results.slice(0, 12)
    if (!slice.length) {
      resultsBox.innerHTML = `<div class="search-modal-empty">未找到与「${q.replace(/</g, '&lt;')}」相关的内容</div>`
      return
    }
    const items = await Promise.all(slice.map(r => r.data()))
    resultsBox.innerHTML = items
      .map(
        item =>
          `<a class="search-result-item" href="${item.url}">` +
          `<div class="search-result-title">${(item.meta && item.meta.title) || item.url}</div>` +
          `<div class="search-result-excerpt">${item.excerpt || ''}</div>` +
          '</a>',
      )
      .join('')
  }

  const openModal = () => {
    ensureModal()
    backdrop.hidden = false
    document.body.style.overflow = 'hidden'
    setTimeout(() => input?.focus(), 20)
    loadPagefind()
  }

  const closeModal = () => {
    if (!backdrop) return
    backdrop.hidden = true
    document.body.style.overflow = ''
  }

  triggers.forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault()
      openModal()
    })
  })

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (backdrop && !backdrop.hidden) closeModal()
      else openModal()
      return
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement?.tagName
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !document.activeElement?.isContentEditable) {
        e.preventDefault()
        openModal()
      }
      return
    }
    if (e.key === 'Escape' && backdrop && !backdrop.hidden) {
      closeModal()
    }
  })
})()
