;(() => {
  const content = document.querySelector('article.post .post-content')
  if (!content) return

  const images = Array.from(content.querySelectorAll('img'))
  if (!images.length) return

  const overlay = document.createElement('div')
  overlay.className = 'lightbox-overlay'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.innerHTML = '<button type="button" class="lightbox-close" aria-label="关闭大图"><i class="bi bi-x-lg"></i></button><img alt="">'
  document.body.appendChild(overlay)

  const previewImg = overlay.querySelector('img')
  const closeBtn = overlay.querySelector('.lightbox-close')

  const close = () => {
    overlay.classList.remove('is-open')
    document.body.style.overflow = ''
  }

  images.forEach(img => {
    img.addEventListener('click', () => {
      previewImg.src = img.currentSrc || img.src
      previewImg.alt = img.alt || ''
      overlay.classList.add('is-open')
      document.body.style.overflow = 'hidden'
    })
  })

  overlay.addEventListener('click', e => {
    if (e.target === overlay || e.target === closeBtn || closeBtn.contains(e.target)) close()
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlay.classList.contains('is-open')) close()
  })
})()
