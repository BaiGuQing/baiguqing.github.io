;(() => {
  const blocks = Array.from(document.querySelectorAll('[data-mermaid-block]'))
  if (!blocks.length) return

  const configRoot = (document.body?.dataset?.configRoot || '/').replace(/\/?$/, '/')
  const mermaidUrl = `${configRoot}vendor/mermaid/mermaid.min.js`

  const isDarkMode = () => {
    const scheme = document.body?.dataset?.colorScheme
    if (scheme === 'dark') return true
    if (scheme === 'light') return false
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
  }

  const getThemeConfig = dark => ({
    startOnLoad: false,
    securityLevel: 'loose',
    theme: 'base',
    htmlLabels: false,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    flowchart: {
      curve: 'basis',
      padding: 16,
      nodeSpacing: 36,
      rankSpacing: 46,
      wrappingWidth: 260,
      htmlLabels: false,
      useMaxWidth: true,
    },
    themeVariables: dark
      ? {
          darkMode: true,
          background: 'transparent',
          primaryColor: '#26231f',
          primaryTextColor: '#ede7dd',
          primaryBorderColor: '#d98a63',
          secondaryColor: '#1e1c19',
          secondaryTextColor: '#dcd5c9',
          secondaryBorderColor: '#a66b4c',
          tertiaryColor: '#2e2a24',
          tertiaryTextColor: '#ede7dd',
          tertiaryBorderColor: '#d98a63',
          lineColor: '#b58468',
          textColor: '#ede7dd',
          edgeLabelBackground: '#1e1c19',
          clusterBkg: 'rgba(217, 138, 99, 0.08)',
          clusterBorder: 'rgba(217, 138, 99, 0.35)',
          fontSize: '14px',
        }
      : {
          darkMode: false,
          background: 'transparent',
          primaryColor: '#faf6ef',
          primaryTextColor: '#1f1d1a',
          primaryBorderColor: '#9e472a',
          secondaryColor: '#ffffff',
          secondaryTextColor: '#2c2823',
          secondaryBorderColor: '#c2856d',
          tertiaryColor: '#f2ede4',
          tertiaryTextColor: '#1f1d1a',
          tertiaryBorderColor: '#9e472a',
          lineColor: '#8e513b',
          textColor: '#1f1d1a',
          edgeLabelBackground: '#faf8f4',
          clusterBkg: 'rgba(158, 71, 42, 0.05)',
          clusterBorder: 'rgba(158, 71, 42, 0.28)',
          fontSize: '14px',
        },
  })

  const buildShell = block => {
    if (block.dataset.mermaidReady === '1') return
    block.dataset.mermaidReady = '1'

    const source = decodeURIComponent(block.dataset.mermaidSource || '')
    const firstLine = (source.split(/\r?\n/)[0] || '').trim()
    const diagramKind = firstLine.split(/\s+/)[0]?.toUpperCase() || 'MERMAID'

    const header = document.createElement('div')
    header.className = 'mermaid-header'
    header.innerHTML =
      `<span class="mermaid-badge"><span class="mermaid-dot" aria-hidden="true"></span><span>${diagramKind}</span></span>` +
      '<button type="button" class="mermaid-btn" data-mermaid-toggle-src><i class="bi bi-code-slash"></i><span>源码</span></button>'

    const canvas = document.createElement('div')
    canvas.className = 'mermaid-canvas'
    canvas.textContent = '渲染流程图中…'

    const raw = document.createElement('div')
    raw.className = 'mermaid-raw'
    raw.hidden = true
    raw.textContent = source

    block.appendChild(header)
    block.appendChild(canvas)
    block.appendChild(raw)

    const btn = header.querySelector('[data-mermaid-toggle-src]')
    btn?.addEventListener('click', () => {
      const showingRaw = !raw.hidden
      raw.hidden = showingRaw
      canvas.hidden = !showingRaw
      btn.classList.toggle('is-active', !showingRaw)
      const label = btn.querySelector('span')
      if (label) label.textContent = showingRaw ? '源码' : '图表'
    })
  }

  let serial = 0
  const renderAll = async () => {
    if (!window.mermaid) return
    window.mermaid.initialize(getThemeConfig(isDarkMode()))
    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i]
      buildShell(block)
      const canvas = block.querySelector('.mermaid-canvas')
      const source = decodeURIComponent(block.dataset.mermaidSource || '')
      if (!canvas || !source) continue
      serial += 1
      try {
        const { svg } = await window.mermaid.render(`paper-mermaid-${serial}`, source)
        canvas.innerHTML = svg
      } catch (err) {
        canvas.textContent = `Mermaid 渲染失败：${String(err?.message || err)}`
      }
    }
  }

  const loadMermaid = () =>
    new Promise((resolve, reject) => {
      if (window.mermaid) return resolve()
      const s = document.createElement('script')
      s.src = mermaidUrl
      s.async = true
      s.onload = () => resolve()
      s.onerror = reject
      document.head.appendChild(s)
    })

  blocks.forEach(buildShell)

  loadMermaid()
    .then(async () => {
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready } catch {}
      }
      await renderAll()

      let lastDark = isDarkMode()
      const onTheme = () => {
        const nextDark = isDarkMode()
        if (nextDark !== lastDark) {
          lastDark = nextDark
          renderAll()
        }
      }
      if (document.body && typeof MutationObserver === 'function') {
        new MutationObserver(onTheme).observe(document.body, {
          attributes: true,
          attributeFilter: ['data-color-scheme'],
        })
      }
      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)')
        if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onTheme)
      }
    })
    .catch(() => {
      blocks.forEach(block => {
        const canvas = block.querySelector('.mermaid-canvas')
        const raw = block.querySelector('.mermaid-raw')
        if (canvas) canvas.hidden = true
        if (raw) raw.hidden = false
      })
    })
})()
