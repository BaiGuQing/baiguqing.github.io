;(() => {
  const card = document.querySelector('[data-heatmap-card]')
  if (!card) return

  const dataEl = card.querySelector('[data-heatmap-counts]')
  const monthsEl = card.querySelector('[data-heatmap-months]')
  const gridEl = card.querySelector('[data-heatmap-grid]')
  const summaryEl = card.querySelector('[data-heatmap-summary]')
  const scrollEl = card.querySelector('[data-heatmap-scroll]')
  if (!dataEl || !monthsEl || !gridEl) return

  let counts = {}
  try {
    counts = JSON.parse(dataEl.textContent || '{}')
  } catch {
    return
  }

  const weeksCount = Math.max(12, parseInt(card.dataset.heatmapWeeks || '46', 10) || 46)
  const totalPosts = parseInt(card.dataset.heatmapTotal || '0', 10) || 0

  const formatDate = d =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-')

  const parseDateKey = key => {
    const parts = String(key).split('-').map(Number)
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return null
    return new Date(parts[0], parts[1] - 1, parts[2])
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayKey = formatDate(today)

  // Anchor end date to live "today" (or latest post if a post is dated ahead of today)
  let anchor = new Date(today)
  Object.keys(counts).forEach(key => {
    const d = parseDateKey(key)
    if (d && d.getTime() > anchor.getTime()) anchor = d
  })

  // Start on the Sunday of (weeksCount - 1) weeks before anchor's week
  const weekStart = new Date(anchor)
  weekStart.setDate(anchor.getDate() - anchor.getDay())
  const startDay = new Date(weekStart)
  startDay.setDate(weekStart.getDate() - (weeksCount - 1) * 7)

  const monthFrag = document.createDocumentFragment()
  const gridFrag = document.createDocumentFragment()
  let lastMonth = -1
  let activeDays = 0

  for (let w = 0; w < weeksCount; w += 1) {
    const weekDiv = document.createElement('div')
    weekDiv.className = 'archive-heatmap-week'

    for (let d = 0; d < 7; d += 1) {
      const cur = new Date(startDay)
      cur.setDate(startDay.getDate() + w * 7 + d)

      if (d === 0) {
        const m = cur.getMonth()
        if (m !== lastMonth) {
          const span = document.createElement('span')
          span.style.left = `${w * 15}px`
          span.textContent = `${m + 1}月`
          monthFrag.appendChild(span)
          lastMonth = m
        }
      }

      // Stop rightmost week column at anchor date (no blank future squares past today)
      if (cur.getTime() > anchor.getTime()) continue

      const key = formatDate(cur)
      const count = Number(counts[key]) || 0
      if (count > 0) activeDays += 1
      const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4

      const cell = document.createElement('span')
      cell.className = key === todayKey ? 'heat-cell is-today' : 'heat-cell'
      cell.dataset.level = String(level)
      cell.title = key === todayKey
        ? `${key}（今天）：${count} 篇文章`
        : `${key}：${count} 篇文章`
      weekDiv.appendChild(cell)
    }

    gridFrag.appendChild(weekDiv)
  }

  monthsEl.style.minWidth = `${weeksCount * 15}px`
  monthsEl.innerHTML = ''
  monthsEl.appendChild(monthFrag)

  gridEl.innerHTML = ''
  gridEl.appendChild(gridFrag)

  if (summaryEl) {
    summaryEl.textContent = `近一年创作记录（活跃 ${activeDays} 天 · 共 ${totalPosts} 篇 · 截至 ${todayKey}）`
  }

  if (scrollEl) {
    scrollEl.scrollLeft = scrollEl.scrollWidth
  }
})()
