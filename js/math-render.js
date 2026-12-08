;(() => {
  const blocks = Array.from(document.querySelectorAll('[data-math-block]'))
  if (!blocks.length) return

  const configRoot = (document.body?.dataset?.configRoot || '/').replace(/\/?$/, '/')
  const cssUrl = `${configRoot}vendor/katex/katex.min.css`
  const jsUrl = `${configRoot}vendor/katex/katex.min.js`

  const loadCss = () => {
    if (document.querySelector(`link[href="${cssUrl}"]`)) return
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = cssUrl
    document.head.appendChild(link)
  }

  const loadJs = () =>
    new Promise((resolve, reject) => {
      if (window.katex) {
        resolve()
        return
      }
      const script = document.createElement('script')
      script.src = jsUrl
      script.async = true
      script.onload = () => resolve()
      script.onerror = reject
      document.head.appendChild(script)
    })

  const renderAll = () => {
    if (!window.katex) return
    blocks.forEach(el => {
      if (el.dataset.mathRendered === '1') return
      const source = decodeURIComponent(el.dataset.mathSource || '')
      if (!source) return
      const displayMode = el.dataset.mathDisplay === 'true'
      try {
        window.katex.render(source, el, {
          displayMode,
          throwOnError: false,
          strict: 'ignore',
        })
        el.dataset.mathRendered = '1'
      } catch {
        el.textContent = displayMode ? `$$${source}$$` : `$${source}$`
      }
    })
  }

  loadCss()
  loadJs()
    .then(renderAll)
    .catch(() => {
      blocks.forEach(el => {
        const source = decodeURIComponent(el.dataset.mathSource || '')
        const displayMode = el.dataset.mathDisplay === 'true'
        el.textContent = displayMode ? `$$${source}$$` : `$${source}$`
      })
    })
})()
