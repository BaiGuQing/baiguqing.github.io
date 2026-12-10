;(() => {
  const content = document.querySelector('article.post .post-content')
  if (!content) return

  const maxLines = Math.max(8, parseInt(document.body?.dataset?.codeMaxLines || '20', 10) || 20)
  const figures = Array.from(content.querySelectorAll('figure.highlight'))

  figures.forEach(figure => {
    if (figure.closest('.code-fold-wrapper')) return

    const classes = Array.from(figure.classList).filter(c => c !== 'highlight')
    const lang = (classes[0] || 'text').toUpperCase()
    const codeLines = figure.querySelectorAll('td.code .line')
    const lineCount = codeLines.length || String(figure.querySelector('td.code')?.textContent || '').split('\n').length

    const wrapper = document.createElement('div')
    wrapper.className = 'code-fold-wrapper'

    const header = document.createElement('div')
    header.className = 'code-fold-header'
    header.innerHTML =
      `<span class="code-fold-meta"><span>${lang}</span><span class="code-fold-lines">${lineCount} 行</span></span>` +
      '<div class="code-fold-actions">' +
      '<button type="button" class="code-action-btn" data-code-copy><i class="bi bi-copy"></i><span>复制</span></button>' +
      '<button type="button" class="code-action-btn" data-code-toggle><i class="bi bi-chevron-up"></i><span>折叠</span></button>' +
      '</div>'

    const body = document.createElement('div')
    body.className = 'code-fold-body'

    figure.parentNode.insertBefore(wrapper, figure)
    body.appendChild(figure)
    wrapper.appendChild(header)
    wrapper.appendChild(body)

    const toggleBtn = header.querySelector('[data-code-toggle]')
    const copyBtn = header.querySelector('[data-code-copy]')

    const setCollapsed = collapsed => {
      wrapper.classList.toggle('is-collapsed', collapsed)
      if (!collapsed && wrapper.dataset.wasClamped === '1') {
        wrapper.classList.add('is-clamped')
      }
      if (toggleBtn) {
        toggleBtn.innerHTML = collapsed
          ? '<i class="bi bi-chevron-down"></i><span>展开</span>'
          : '<i class="bi bi-chevron-up"></i><span>折叠</span>'
      }
    }

    toggleBtn?.addEventListener('click', e => {
      e.stopPropagation()
      setCollapsed(!wrapper.classList.contains('is-collapsed'))
    })

    header.addEventListener('click', e => {
      if (e.target.closest('button')) return
      setCollapsed(!wrapper.classList.contains('is-collapsed'))
    })

    copyBtn?.addEventListener('click', async e => {
      e.stopPropagation()
      const codeCell = figure.querySelector('td.code')
      const text = codeCell ? codeCell.innerText : figure.innerText
      try {
        await navigator.clipboard.writeText(text)
        copyBtn.innerHTML = '<i class="bi bi-check2"></i><span>已复制</span>'
        setTimeout(() => {
          copyBtn.innerHTML = '<i class="bi bi-copy"></i><span>复制</span>'
        }, 1800)
      } catch {}
    })

    if (lineCount > maxLines) {
      wrapper.classList.add('is-clamped')
      wrapper.dataset.wasClamped = '1'
      const bar = document.createElement('div')
      bar.className = 'code-clamp-bar'
      const expandBtn = document.createElement('button')
      expandBtn.type = 'button'
      expandBtn.className = 'code-clamp-btn'
      expandBtn.innerHTML = `<i class="bi bi-arrows-expand"></i><span>展开全部 ${lineCount} 行代码</span>`
      expandBtn.addEventListener('click', () => {
        wrapper.classList.remove('is-clamped')
        wrapper.dataset.wasClamped = '0'
      })
      bar.appendChild(expandBtn)
      wrapper.appendChild(bar)
    }
  })
})()
