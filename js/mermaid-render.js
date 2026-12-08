;(() => {
  const blocks = Array.from(document.querySelectorAll('[data-mermaid-block]'))
  if (!blocks.length) return

  const configRoot = document.body?.dataset?.configRoot || '/'
  const mermaidUrl = `${configRoot.replace(/\/?$/, '/')}vendor/mermaid/mermaid.min.js`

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
      '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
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
          primaryColor: '#251f38',
          primaryTextColor: '#f1eefb',
          primaryBorderColor: '#8a5cf5',
          secondaryColor: '#1d192b',
          secondaryTextColor: '#e4dff5',
          secondaryBorderColor: '#6d4cd1',
          tertiaryColor: '#2a223f',
          tertiaryTextColor: '#f1eefb',
          tertiaryBorderColor: '#a78bfa',
          lineColor: '#9f87e8',
          textColor: '#ece8f8',
          edgeLabelBackground: '#1b1729',
          clusterBkg: 'rgba(138, 92, 245, 0.08)',
          clusterBorder: 'rgba(167, 139, 250, 0.35)',
          fontSize: '14px',
        }
      : {
          darkMode: false,
          background: 'transparent',
          primaryColor: '#f4f0ff',
          primaryTextColor: '#1f1a33',
          primaryBorderColor: '#8a5cf5',
          secondaryColor: '#ffffff',
          secondaryTextColor: '#2a2342',
          secondaryBorderColor: '#b59cf7',
          tertiaryColor: '#efe8ff',
          tertiaryTextColor: '#1f1a33',
          tertiaryBorderColor: '#8a5cf5',
          lineColor: '#7c53e6',
          textColor: '#241e38',
          edgeLabelBackground: '#f7f4ff',
          clusterBkg: 'rgba(138, 92, 245, 0.06)',
          clusterBorder: 'rgba(138, 92, 245, 0.3)',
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
    header.innerHTML = `
      <span class="mermaid-badge">
        <span class="mermaid-dot" aria-hidden="true"></span>
        <span>${diagramKind}</span>
      </span>
      <div class="mermaid-actions">
        <button type="button" class="mermaid-btn" data-mermaid-toggle-src title="查看源码">
          <i class="bi bi-code-slash" aria-hidden="true"></i>
          <span>源码</span>
        </button>
      </div>
    `

    const canvas = document.createElement('div')
    canvas.className = 'mermaid-canvas'
    canvas.innerHTML = '<span class="mermaid-loading">渲染流程图中…</span>'

    const raw = document.createElement('div')
    raw.className = 'mermaid-raw'
    raw.hidden = true
    raw.textContent = source

    block.appendChild(header)
    block.appendChild(canvas)
    block.appendChild(raw)

    const toggleBtn = header.querySelector('[data-mermaid-toggle-src]')
    toggleBtn?.addEventListener('click', () => {
      const showingRaw = !raw.hidden
      raw.hidden = showingRaw
      canvas.hidden = !showingRaw
      toggleBtn.classList.toggle('is-active', !showingRaw)
      const label = toggleBtn.querySelector('span')
      if (label) label.textContent = showingRaw ? '源码' : '图表'
    })
  }

  let renderSerial = 0

  const renderAll = async () => {
    if (!window.mermaid) return
    const dark = isDarkMode()
    window.mermaid.initialize(getThemeConfig(dark))

    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i]
      buildShell(block)
      const canvas = block.querySelector('.mermaid-canvas')
      const source = decodeURIComponent(block.dataset.mermaidSource || '')
      if (!canvas || !source) continue

      renderSerial += 1
      const id = `cupertino-mermaid-${renderSerial}`
      try {
        const { svg } = await window.mermaid.render(id, source)
        canvas.innerHTML = svg
      } catch (err) {
        canvas.innerHTML = `<div class="mermaid-error">Mermaid 渲染失败：${String(err?.message || err)}</div>`
      }
    }
  }

  const loadMermaid = () =>
    new Promise((resolve, reject) => {
      if (window.mermaid) {
        resolve()
        return
      }
      const script = document.createElement('script')
      script.src = mermaidUrl
      script.async = true
      script.onload = () => resolve()
      script.onerror = reject
      document.head.appendChild(script)
    })

  blocks.forEach(buildShell)

  loadMermaid()
    .then(async () => {
      if (document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready
        } catch {
          // ignore
        }
      }
      await renderAll()

      let lastDark = isDarkMode()
      const handleThemeChange = () => {
        const nextDark = isDarkMode()
        if (nextDark !== lastDark) {
          lastDark = nextDark
          renderAll()
        }
      }

      if (document.body && typeof MutationObserver === 'function') {
        const observer = new MutationObserver(handleThemeChange)
        observer.observe(document.body, {
          attributes: true,
          attributeFilter: ['data-color-scheme'],
        })
      }

      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)')
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', handleThemeChange)
        }
      }
    })
    .catch(() => {
      blocks.forEach(block => {
        const canvas = block.querySelector('.mermaid-canvas')
        const pre = block.querySelector('.mermaid-raw')
        if (canvas) canvas.hidden = true
        if (pre) pre.hidden = false
      })
    })
})()
