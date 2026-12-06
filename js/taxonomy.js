;(() => {
  const page = document.querySelector('[data-taxonomy-page]')
  if (!page) return

  const controls = page.querySelector('[data-taxonomy-controls]')
  const tree = page.querySelector('[data-taxonomy-tree]')
  const filter = page.querySelector('[data-taxonomy-filter]')
  const clearButton = page.querySelector('[data-taxonomy-clear]')
  const visibleCount = page.querySelector('[data-taxonomy-visible-count]')
  const emptyState = page.querySelector('[data-taxonomy-empty]')
  const sortButtons = Array.from(page.querySelectorAll('[data-taxonomy-sort]'))
  const toggleAllBtn = page.querySelector('[data-taxonomy-toggle-all]')
  const toggleAllLabel = page.querySelector('[data-toggle-all-label]')
  const branches = Array.from(page.querySelectorAll('[data-taxonomy-branch]'))
  const normalize = value => String(value || '').trim().toLocaleLowerCase()

  const animMap = new WeakMap()

  const cancelDetailsAnim = details => {
    const state = animMap.get(details)
    if (!state) return
    if (state.heightAnim) state.heightAnim.cancel()
    if (state.bodyAnim) state.bodyAnim.cancel()
    animMap.delete(details)
  }

  const getDetailsParts = details => {
    const summary = details.querySelector(':scope > summary')
    const body = summary ? summary.nextElementSibling : null
    return { summary, body }
  }

  const clearDetailsInline = details => {
    details.style.height = ''
    details.style.overflow = ''
    details.classList.remove('is-animating', 'is-closing', 'is-expanding')
  }

  const expandDetails = (details, delay = 0) => {
    const { summary, body } = getDetailsParts(details)
    if (!summary || !body || typeof details.animate !== 'function') {
      details.open = true
      clearDetailsInline(details)
      return
    }

    const startHeight = details.getBoundingClientRect().height
    cancelDetailsAnim(details)

    details.classList.remove('is-closing')
    details.classList.add('is-animating', 'is-expanding')
    details.style.overflow = 'hidden'
    details.open = true

    const endHeight = details.getBoundingClientRect().height
    if (Math.abs(endHeight - startHeight) < 2) {
      clearDetailsInline(details)
      return
    }

    const duration = Math.min(440, Math.max(320, 230 + Math.sqrt(Math.abs(endHeight - startHeight)) * 10))
    const easing = 'cubic-bezier(0.16, 1, 0.3, 1)'

    const heightAnim = details.animate(
      [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
      { duration, delay, easing, fill: 'both' },
    )

    const bodyAnim = body.animate(
      [
        { opacity: 0, transform: 'translateY(-14px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: Math.round(duration * 0.94), delay, easing, fill: 'both' },
    )

    const state = { heightAnim, bodyAnim, mode: 'expanding' }
    animMap.set(details, state)

    heightAnim.onfinish = () => {
      if (animMap.get(details) !== state) return
      animMap.delete(details)
      heightAnim.cancel()
      bodyAnim.cancel()
      clearDetailsInline(details)
    }
  }

  const shrinkDetails = (details, { delay = 0, onDone } = {}) => {
    const { summary, body } = getDetailsParts(details)
    if (!summary || !body || typeof details.animate !== 'function') {
      details.open = false
      clearDetailsInline(details)
      if (onDone) onDone()
      return
    }

    const startHeight = details.getBoundingClientRect().height
    cancelDetailsAnim(details)

    const cs = window.getComputedStyle(details)
    const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)
    const endHeight = summary.getBoundingClientRect().height + borderY

    if (Math.abs(startHeight - endHeight) < 2) {
      details.open = false
      clearDetailsInline(details)
      if (onDone) onDone()
      return
    }

    details.classList.remove('is-expanding')
    details.classList.add('is-animating', 'is-closing')
    details.style.overflow = 'hidden'

    const duration = Math.min(360, Math.max(250, 180 + Math.sqrt(Math.abs(startHeight - endHeight)) * 8.5))
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)'

    const heightAnim = details.animate(
      [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
      { duration, delay, easing, fill: 'both' },
    )

    const bodyAnim = body.animate(
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-10px)' },
      ],
      { duration: Math.round(duration * 0.8), delay, easing, fill: 'both' },
    )

    const state = { heightAnim, bodyAnim, mode: 'closing' }
    animMap.set(details, state)

    heightAnim.onfinish = () => {
      if (animMap.get(details) !== state) return
      animMap.delete(details)
      details.open = false
      heightAnim.cancel()
      bodyAnim.cancel()
      clearDetailsInline(details)
      if (onDone) onDone()
    }
  }

  page.addEventListener('click', event => {
    if (event.target.closest('a, button')) return
    const summary = event.target.closest('summary')
    if (!summary || !page.contains(summary)) return
    const details = summary.parentElement
    if (!details || details.tagName !== 'DETAILS') return

    event.preventDefault()
    const current = animMap.get(details)
    if (current?.mode === 'closing' || !details.open) {
      expandDetails(details)
    } else {
      shrinkDetails(details)
    }
  })

  let savedOpenState = null

  const captureOpenState = () => {
    savedOpenState = new Map()
    page.querySelectorAll('details').forEach(details => {
      savedOpenState.set(details, details.open)
    })
  }

  const restoreOpenState = () => {
    if (!savedOpenState) return
    savedOpenState.forEach((open, details) => {
      details.open = open
    })
    savedOpenState = null
  }

  const updateVisibleCount = count => {
    if (visibleCount) visibleCount.textContent = String(count)
    if (emptyState) emptyState.hidden = count !== 0
  }

  const applyFilter = () => {
    const query = normalize(filter?.value)
    const searchStarting = query && !savedOpenState

    if (searchStarting) captureOpenState()

    let count = 0
    branches.forEach(branch => {
      const rootMatches = normalize(branch.dataset.taxonomyRootSearch).includes(query)
      const subbranches = Array.from(
        branch.querySelectorAll('[data-taxonomy-subbranch]'),
      )
      let matchingSubbranches = 0

      subbranches.forEach(subbranch => {
        const matches = !query
          || rootMatches
          || normalize(subbranch.dataset.taxonomySearch).includes(query)

        subbranch.hidden = !matches
        if (matches) matchingSubbranches += 1

        if (query && matches && !rootMatches) {
          const details = subbranch.querySelector('details')
          if (details) details.open = true
        }
      })

      const matches = !query || rootMatches || matchingSubbranches > 0
      branch.hidden = !matches

      if (matches) {
        count += 1
        if (query) {
          const details = branch.querySelector(':scope > details')
          if (details) details.open = true
        }
      }
    })

    if (!query) restoreOpenState()
    if (clearButton) clearButton.hidden = !query
    updateVisibleCount(count)
  }

  const sortBranches = mode => {
    const sorted = branches.slice().sort((left, right) => {
      const leftCount = Number(left.dataset.count) || 0
      const rightCount = Number(right.dataset.count) || 0
      const leftUpdated = Number(left.dataset.updated) || 0
      const rightUpdated = Number(right.dataset.updated) || 0
      const leftName = left.dataset.name || ''
      const rightName = right.dataset.name || ''

      if (mode === 'count') {
        return rightCount - leftCount
          || rightUpdated - leftUpdated
          || leftName.localeCompare(rightName)
      }

      return rightUpdated - leftUpdated
        || rightCount - leftCount
        || leftName.localeCompare(rightName)
    })

    const fragment = document.createDocumentFragment()
    sorted.forEach(branch => fragment.appendChild(branch))
    tree?.appendChild(fragment)

    sortButtons.forEach(button => {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.taxonomySort === mode),
      )
    })
  }

  filter?.addEventListener('input', applyFilter)
  filter?.addEventListener('keydown', event => {
    if (event.key === 'Escape' && filter.value) {
      filter.value = ''
      applyFilter()
    }
  })

  clearButton?.addEventListener('click', () => {
    if (!filter) return
    filter.value = ''
    applyFilter()
    filter.focus()
  })

  sortButtons.forEach(button => {
    button.addEventListener('click', () => {
      sortBranches(button.dataset.taxonomySort || 'recent')
    })
  })

  if (toggleAllBtn) {
    const syncToggleBtn = expanded => {
      toggleAllBtn.setAttribute('aria-pressed', String(expanded))
      if (toggleAllLabel) {
        toggleAllLabel.textContent = expanded ? '全部折叠' : '全部展开'
      }
      const icon = toggleAllBtn.querySelector('i')
      if (icon) {
        icon.className = expanded ? 'bi bi-arrows-collapse' : 'bi bi-arrows-expand'
      }
    }

    toggleAllBtn.addEventListener('click', () => {
      const shouldExpand = toggleAllBtn.getAttribute('aria-pressed') !== 'true'
      const rootBranches = branches.filter(branch => !branch.hidden)
      let staggerIndex = 0

      rootBranches.forEach(branch => {
        const rootDetails = branch.querySelector(':scope > details')
        const subDetailsList = Array.from(branch.querySelectorAll('details details'))
        if (!rootDetails) return

        const delay = Math.min(staggerIndex * 24, 150)
        if (shouldExpand) {
          subDetailsList.forEach(sub => {
            cancelDetailsAnim(sub)
            clearDetailsInline(sub)
            sub.open = true
          })
          if (!rootDetails.open || animMap.get(rootDetails)?.mode === 'closing') {
            expandDetails(rootDetails, delay)
            staggerIndex += 1
          }
        } else {
          if (rootDetails.open && animMap.get(rootDetails)?.mode !== 'closing') {
            shrinkDetails(rootDetails, {
              delay,
              onDone: () => {
                subDetailsList.forEach(sub => {
                  cancelDetailsAnim(sub)
                  clearDetailsInline(sub)
                  sub.open = false
                })
              },
            })
            staggerIndex += 1
          } else {
            subDetailsList.forEach(sub => {
              cancelDetailsAnim(sub)
              clearDetailsInline(sub)
              sub.open = false
            })
          }
        }
      })

      savedOpenState = null
      syncToggleBtn(shouldExpand)
    })
  }

  sortBranches(page.dataset.defaultSort || 'recent')
  applyFilter()
  controls.hidden = false
})()
