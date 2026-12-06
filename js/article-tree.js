;(() => {
  const page = document.querySelector('[data-article-tree-page]')
  const dataEl = document.getElementById('article-tree-data')
  if (!page || !dataEl) return

  let rootData
  try {
    rootData = JSON.parse(dataEl.textContent || '{}')
  } catch {
    return
  }

  const viewport = page.querySelector('[data-tree-viewport]')
  const stage = page.querySelector('[data-tree-stage]')
  const edgesSvg = page.querySelector('[data-tree-edges]')
  const nodesLayer = page.querySelector('[data-tree-nodes]')
  const searchInput = page.querySelector('[data-tree-search]')
  const searchClear = page.querySelector('[data-tree-search-clear]')
  const statusEl = page.querySelector('[data-tree-status]')
  const zoomPctEl = page.querySelector('[data-tree-zoom-pct]')
  const levelBtns = Array.from(page.querySelectorAll('[data-tree-level]'))
  const fitBtns = Array.from(page.querySelectorAll('[data-tree-fit]'))
  const zoomBtns = Array.from(page.querySelectorAll('[data-tree-zoom]'))

  if (!viewport || !stage || !edgesSvg || !nodesLayer) return

  const SVG_NS = 'http://www.w3.org/2000/svg'
  const COL_GAP = 86
  const ROW_GAP = 14
  const NODE_HEIGHT = {
    root: 44,
    category: 38,
    tag: 34,
    post: 32,
  }

  // Index all nodes & parent pointers
  const nodeById = new Map()
  const parentById = new Map()
  const expandedIds = new Set()

  const indexTree = (node, parent = null) => {
    nodeById.set(node.id, node)
    if (parent) parentById.set(node.id, parent.id)
    // Default expanded: root + all categories (so root -> categories -> tags forms a full visible tree)
    if (node.type === 'root' || node.type === 'category') {
      expandedIds.add(node.id)
    }
    if (Array.isArray(node.children)) {
      node.children.forEach(child => indexTree(child, node))
    }
  }
  indexTree(rootData)

  const domNodes = new Map()
  const domEdges = new Map()
  const measuredWidths = new Map()

  const createNodeEl = (node, hasChildren) => {
    const el = document.createElement(node.type === 'post' ? 'a' : 'div')
    el.className = `tree-vnode tree-vnode--${node.type}`
    el.dataset.nodeId = node.id
    if (node.type === 'post' && node.url) {
      el.href = node.url
    } else {
      el.setAttribute('role', 'button')
      el.tabIndex = 0
    }

    const icon = document.createElement('i')
    icon.className = `bi ${iconForType(node.type)} tree-vnode-icon`
    icon.setAttribute('aria-hidden', 'true')
    el.appendChild(icon)

    const label = document.createElement('span')
    label.className = 'tree-vnode-label'
    label.textContent = node.label
    label.title = node.label
    el.appendChild(label)

    if (typeof node.count === 'number') {
      const count = document.createElement('span')
      count.className = 'tree-vnode-count'
      count.textContent = String(node.count)
      el.appendChild(count)
    }

    if (node.date) {
      const dateEl = document.createElement('span')
      dateEl.className = 'tree-vnode-date'
      dateEl.textContent = node.date
      el.appendChild(dateEl)
    }

    if (node.type !== 'post' && node.type !== 'root' && node.url) {
      const jump = document.createElement('a')
      jump.className = 'tree-vnode-jump'
      jump.href = node.url
      jump.title = `前往「${node.label}」列表`
      jump.innerHTML = '<i class="bi bi-arrow-up-right" aria-hidden="true"></i>'
      jump.addEventListener('click', e => e.stopPropagation())
      el.appendChild(jump)
    }

    if (hasChildren) {
      const toggle = document.createElement('span')
      toggle.className = 'tree-vnode-toggle'
      toggle.textContent = '+'
      toggle.setAttribute('aria-hidden', 'true')
      el.appendChild(toggle)
    }

    el.addEventListener('mouseenter', () => {
      hoveredAncestors = getAncestorChain(node.id)
      applyHighlightClasses()
    })
    el.addEventListener('mouseleave', () => {
      hoveredAncestors = new Set()
      applyHighlightClasses()
    })

    if (node.type !== 'post' && hasChildren) {
      const onToggle = event => {
        if (event.target.closest('a')) return
        if (expandedIds.has(node.id)) {
          expandedIds.delete(node.id)
        } else {
          expandedIds.add(node.id)
        }
        render()
      }
      el.addEventListener('click', onToggle)
      el.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onToggle(event)
        }
      })
    }

    return el
  }

  const collectVisibleNodes = () => {
    const list = []
    const walk = node => {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0
      list.push({ node, hasChildren })
      if (hasChildren && expandedIds.has(node.id)) {
        node.children.forEach(walk)
      }
    }
    walk(rootData)
    return list
  }

  const getNodeWidth = node => measuredWidths.get(node.id) || 140

  // Compute tidy horizontal tree layout using exact measured DOM widths
  const computeLayout = () => {
    const visibleNodes = []
    const visibleEdges = []
    const depthMaxWidth = new Map()

    const measureDepths = (node, depth) => {
      const w = getNodeWidth(node)
      depthMaxWidth.set(depth, Math.max(depthMaxWidth.get(depth) || 0, w))
      if (expandedIds.has(node.id) && Array.isArray(node.children) && node.children.length) {
        node.children.forEach(child => measureDepths(child, depth + 1))
      }
    }
    measureDepths(rootData, 0)

    const depthX = new Map()
    let accX = 48
    const maxDepth = Math.max(...Array.from(depthMaxWidth.keys()), 0)
    for (let d = 0; d <= maxDepth; d += 1) {
      depthX.set(d, accX)
      accX += (depthMaxWidth.get(d) || 140) + COL_GAP
    }

    let cursorY = 48

    const place = (node, depth) => {
      const h = NODE_HEIGHT[node.type] || 34
      const w = getNodeWidth(node)
      const x = depthX.get(depth) || 48
      const hasChildren = Array.isArray(node.children) && node.children.length > 0
      const isExpanded = hasChildren && expandedIds.has(node.id)

      let y
      if (!isExpanded) {
        y = cursorY + h / 2
        cursorY += h + ROW_GAP
      } else {
        const childPositions = node.children.map(child => place(child, depth + 1))
        y = (childPositions[0].y + childPositions[childPositions.length - 1].y) / 2
        childPositions.forEach(childPos => {
          visibleEdges.push({
            id: `${node.id}->${childPos.node.id}`,
            from: { id: node.id, x: x + w, y },
            to: { id: childPos.node.id, x: childPos.x, y: childPos.y },
            type: childPos.node.type,
          })
        })
      }

      const item = { node, x, y, w, h, hasChildren, isExpanded }
      visibleNodes.push(item)
      return item
    }

    place(rootData, 0)

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    visibleNodes.forEach(n => {
      minX = Math.min(minX, n.x)
      maxX = Math.max(maxX, n.x + n.w)
      minY = Math.min(minY, n.y - n.h / 2)
      maxY = Math.max(maxY, n.y + n.h / 2)
    })

    return {
      nodes: visibleNodes,
      edges: visibleEdges,
      bounds: { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY },
    }
  }

  // Camera state (pan + zoom)
  const cam = { x: 0, y: 0, scale: 1 }
  let currentLayout = null
  let activeSearchMatches = new Set()
  let activeSearchAncestors = new Set()
  let hoveredAncestors = new Set()

  const applyCamera = (smooth = false) => {
    stage.classList.toggle('is-smooth-pan', smooth)
    stage.style.transform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.scale.toFixed(4)})`
    if (zoomPctEl) {
      zoomPctEl.textContent = `${Math.round(cam.scale * 100)}%`
    }
  }

  const fitToView = (smooth = true) => {
    if (!currentLayout) return
    const { bounds } = currentLayout
    const rect = viewport.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const padX = 56
    const padY = 56
    const availW = Math.max(120, rect.width - padX * 2)
    const availH = Math.max(120, rect.height - padY * 2)
    const scaleX = availW / Math.max(1, bounds.width)
    const scaleY = availH / Math.max(1, bounds.height)
    const targetScale = Math.max(0.35, Math.min(1.12, Math.min(scaleX, scaleY)))

    cam.scale = targetScale
    cam.x = (rect.width - bounds.width * targetScale) / 2 - bounds.minX * targetScale
    cam.y = (rect.height - bounds.height * targetScale) / 2 - bounds.minY * targetScale
    applyCamera(smooth)
  }

  const centerOnNode = (nodeId, smooth = true) => {
    if (!currentLayout) return
    const item = currentLayout.nodes.find(n => n.node.id === nodeId)
    if (!item) return
    const rect = viewport.getBoundingClientRect()
    const targetScale = Math.max(cam.scale, 0.92)
    cam.scale = Math.min(1.25, targetScale)
    cam.x = rect.width / 2 - (item.x + item.w / 2) * cam.scale
    cam.y = rect.height / 2 - item.y * cam.scale
    applyCamera(smooth)
  }

  const getAncestorChain = id => {
    const chain = new Set()
    let cur = id
    while (cur) {
      chain.add(cur)
      cur = parentById.get(cur)
    }
    return chain
  }

  const buildPathD = edge => {
    const dx = Math.max(36, (edge.to.x - edge.from.x) * 0.52)
    return `M ${edge.from.x.toFixed(1)} ${edge.from.y.toFixed(1)} C ${(edge.from.x + dx).toFixed(1)} ${edge.from.y.toFixed(1)}, ${(edge.to.x - dx).toFixed(1)} ${edge.to.y.toFixed(1)}, ${edge.to.x.toFixed(1)} ${edge.to.y.toFixed(1)}`
  }

  const iconForType = type => {
    if (type === 'root') return 'bi-diagram-3-fill'
    if (type === 'category') return 'bi-folder2-open'
    if (type === 'tag') return 'bi-tag'
    return 'bi-file-earmark-text'
  }

  const applyHighlightClasses = () => {
    const hasSearch = activeSearchMatches.size > 0
    const hasHover = hoveredAncestors.size > 0

    domNodes.forEach((el, id) => {
      const isMatch = activeSearchMatches.has(id)
      const inSearchPath = activeSearchAncestors.has(id)
      const inHoverPath = hoveredAncestors.has(id)

      el.classList.toggle('is-match', isMatch)
      el.classList.toggle('is-highlighted', inHoverPath || (!hasHover && inSearchPath && !isMatch))
      el.classList.toggle(
        'is-dimmed',
        (hasHover && !inHoverPath) || (!hasHover && hasSearch && !inSearchPath),
      )
    })

    domEdges.forEach(pathEl => {
      const toId = pathEl.dataset.toId
      const inHoverPath = hoveredAncestors.has(toId)
      const inSearchPath = activeSearchAncestors.has(toId)

      pathEl.classList.toggle('is-highlighted', inHoverPath || (!hasHover && inSearchPath))
      pathEl.classList.toggle(
        'is-dimmed',
        (hasHover && !inHoverPath) || (!hasHover && hasSearch && !inSearchPath),
      )
    })
  }

  const render = () => {
    const visibleList = collectVisibleNodes()
    const nextNodeIds = new Set(visibleList.map(item => item.node.id))
    const newlyCreatedIds = new Set()

    // Remove collapsed nodes first
    domNodes.forEach((el, id) => {
      if (!nextNodeIds.has(id)) {
        el.remove()
        domNodes.delete(id)
      }
    })

    // Mount any new nodes so we can measure their exact natural pixel width
    visibleList.forEach(({ node, hasChildren }) => {
      let el = domNodes.get(node.id)
      if (!el) {
        el = createNodeEl(node, hasChildren)
        const pId = parentById.get(node.id)
        const pEl = pId ? domNodes.get(pId) : null
        if (pEl && pEl.dataset.posX && pEl.dataset.posY) {
          el.style.opacity = '0'
          el.style.transform = `translate3d(${pEl.dataset.posX}px, ${pEl.dataset.posY}px, 0)`
        }
        nodesLayer.appendChild(el)
        domNodes.set(node.id, el)
        newlyCreatedIds.add(node.id)
      }
    })

    // Measure exact natural widths (offsetWidth is unaffected by stage scale)
    visibleList.forEach(({ node }) => {
      const el = domNodes.get(node.id)
      if (el) {
        measuredWidths.set(node.id, Math.ceil(el.offsetWidth))
      }
    })

    const layout = computeLayout()
    currentLayout = layout

    const nextEdgeIds = new Set(layout.edges.map(e => e.id))

    // Remove collapsed edges
    domEdges.forEach((el, id) => {
      if (!nextEdgeIds.has(id)) {
        el.remove()
        domEdges.delete(id)
      }
    })

    // Update or create edges
    layout.edges.forEach(edge => {
      let pathEl = domEdges.get(edge.id)
      if (!pathEl) {
        pathEl = document.createElementNS(SVG_NS, 'path')
        pathEl.setAttribute('class', `tree-edge tree-edge--${edge.type}`)
        pathEl.dataset.toId = edge.to.id
        edgesSvg.appendChild(pathEl)
        domEdges.set(edge.id, pathEl)
      }
      pathEl.setAttribute('d', buildPathD(edge))
    })

    // Position all visible nodes
    layout.nodes.forEach(item => {
      const { node, x, y, h, isExpanded } = item
      const el = domNodes.get(node.id)
      if (!el) return

      el.classList.toggle('is-expanded', isExpanded)
      const toggleEl = el.querySelector('.tree-vnode-toggle')
      if (toggleEl) {
        toggleEl.textContent = isExpanded ? '−' : '+'
      }

      const posX = Math.round(x)
      const posY = Math.round(y - h / 2)
      el.dataset.posX = String(posX)
      el.dataset.posY = String(posY)

      if (newlyCreatedIds.has(node.id)) {
        requestAnimationFrame(() => {
          el.style.opacity = ''
          el.style.transform = `translate3d(${posX}px, ${posY}px, 0)`
        })
      } else {
        el.style.transform = `translate3d(${posX}px, ${posY}px, 0)`
      }
    })

    applyHighlightClasses()
  }

  // Pan & Zoom interactions
  let isDragging = false
  let dragStartX = 0
  let dragStartY = 0
  let camStartX = 0
  let camStartY = 0

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    if (event.target.closest('.tree-vnode, .tree-zoom-hud')) return
    isDragging = true
    dragStartX = event.clientX
    dragStartY = event.clientY
    camStartX = cam.x
    camStartY = cam.y
    viewport.classList.add('is-dragging')
    viewport.setPointerCapture(event.pointerId)
  })

  viewport.addEventListener('pointermove', event => {
    if (!isDragging) return
    cam.x = camStartX + (event.clientX - dragStartX)
    cam.y = camStartY + (event.clientY - dragStartY)
    applyCamera(false)
  })

  const endDrag = () => {
    if (!isDragging) return
    isDragging = false
    viewport.classList.remove('is-dragging')
  }
  viewport.addEventListener('pointerup', endDrag)
  viewport.addEventListener('pointercancel', endDrag)

  const zoomAt = (factor, clientX, clientY, smooth = false) => {
    const rect = viewport.getBoundingClientRect()
    const px = clientX - rect.left
    const py = clientY - rect.top
    const nextScale = Math.max(0.28, Math.min(2.2, cam.scale * factor))
    const ratio = nextScale / cam.scale
    cam.x = px - (px - cam.x) * ratio
    cam.y = py - (py - cam.y) * ratio
    cam.scale = nextScale
    applyCamera(smooth)
  }

  viewport.addEventListener(
    'wheel',
    event => {
      event.preventDefault()
      const factor = event.deltaY < 0 ? 1.12 : 0.89
      zoomAt(factor, event.clientX, event.clientY, false)
    },
    { passive: false },
  )

  zoomBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const rect = viewport.getBoundingClientRect()
      const factor = btn.dataset.treeZoom === 'in' ? 1.22 : 0.82
      zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2, true)
    })
  })

  fitBtns.forEach(btn => {
    btn.addEventListener('click', () => fitToView(true))
  })

  // Level presets
  const setLevel = level => {
    expandedIds.clear()
    expandedIds.add(rootData.id)

    if (level === 'tags' || level === 'all') {
      nodeById.forEach(node => {
        if (node.type === 'category') expandedIds.add(node.id)
        if (level === 'all' && node.type === 'tag') expandedIds.add(node.id)
      })
    }

    levelBtns.forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.treeLevel === level)
    })

    render()
    fitToView(true)
  }

  levelBtns.forEach(btn => {
    btn.addEventListener('click', () => setLevel(btn.dataset.treeLevel || 'tags'))
  })

  // Search nodes, auto-expand matching branches, and focus first match
  const runSearch = () => {
    const q = String(searchInput?.value || '').trim().toLocaleLowerCase()
    if (searchClear) searchClear.hidden = !q

    activeSearchMatches = new Set()
    activeSearchAncestors = new Set()

    if (!q) {
      if (statusEl) statusEl.hidden = true
      applyHighlightClasses()
      return
    }

    let firstMatchId = null
    nodeById.forEach(node => {
      if (node.type === 'root') return
      if (String(node.label || '').toLocaleLowerCase().includes(q)) {
        activeSearchMatches.add(node.id)
        if (!firstMatchId) firstMatchId = node.id
        const chain = getAncestorChain(node.id)
        chain.forEach(ancId => {
          activeSearchAncestors.add(ancId)
          if (ancId !== node.id) expandedIds.add(ancId)
        })
      }
    })

    if (statusEl) {
      statusEl.hidden = false
      statusEl.textContent = activeSearchMatches.size
        ? `命中 ${activeSearchMatches.size} 个节点`
        : '无匹配节点'
    }

    render()
    if (firstMatchId) {
      centerOnNode(firstMatchId, true)
    }
  }

  searchInput?.addEventListener('input', runSearch)
  searchInput?.addEventListener('keydown', event => {
    if (event.key === 'Escape' && searchInput.value) {
      searchInput.value = ''
      runSearch()
    }
  })
  searchClear?.addEventListener('click', () => {
    if (!searchInput) return
    searchInput.value = ''
    runSearch()
    searchInput.focus()
  })

  // Initial render & fit
  levelBtns.forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.treeLevel === 'tags')
  })
  render()
  fitToView(false)

  window.addEventListener('resize', () => fitToView(false), { passive: true })
})()
