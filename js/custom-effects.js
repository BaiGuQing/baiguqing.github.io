// Homepage + post-card interactions (restored editorial version)
(function() {
  'use strict';

  function initHeroInteraction() {
    const hero = document.getElementById('hero-interactive');
    if (!hero) return;

    const prefersReducedMotionPointer = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;

    // Soft pointer wash
    if (!prefersReducedMotionPointer && finePointer) {
      let frame = null;
      let tx = 70;
      let ty = 40;
      let cx = 70;
      let cy = 40;

      function render() {
        cx += (tx - cx) * 0.08;
        cy += (ty - cy) * 0.08;
        hero.style.setProperty('--mx', cx.toFixed(2) + '%');
        hero.style.setProperty('--my', cy.toFixed(2) + '%');

        if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
          frame = requestAnimationFrame(render);
        } else {
          frame = null;
        }
      }

      hero.addEventListener('pointermove', event => {
        const rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        tx = ((event.clientX - rect.left) / rect.width) * 100;
        ty = ((event.clientY - rect.top) / rect.height) * 100;
        if (!frame) frame = requestAnimationFrame(render);
      }, { passive: true });

      hero.addEventListener('pointerleave', () => {
        tx = 70;
        ty = 40;
        if (!frame) frame = requestAnimationFrame(render);
      });
    }

  }


  // Full-viewport particle field — not limited to the hero.
  // Fixed canvas, pointer-events none; ring follows the cursor anywhere.
  function initSiteParticles() {
    let canvas = document.getElementById('site-particles');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'site-particles';
      canvas.className = 'site-particles';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.prepend(canvas);
    }

    // Hide legacy hero canvas if present (homepage markup)
    const legacy = document.getElementById('hero-particles');
    if (legacy) {
      legacy.style.display = 'none';
    }

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let particles = [];
    let particlesAnimFrame = null;

    // Pre-render 72 hue buckets (5° step, visually indistinguishable) for light & dark
    // onto a single offscreen sprite atlas: eliminates 520 HSL string allocations and
    // 520 roundRect path tessellations per frame while keeping identical visuals.
    const HUE_BUCKETS = 72;
    const SPRITE_W = 48;
    const SPRITE_H = 36;
    const BASE_DASH_W = 20;
    const BASE_DASH_H = BASE_DASH_W * 0.42;
    const spriteAtlas = document.createElement('canvas');
    spriteAtlas.width = HUE_BUCKETS * SPRITE_W;
    spriteAtlas.height = SPRITE_H * 2;
    const atlasCtx = spriteAtlas.getContext('2d');
    if (atlasCtx) {
      const modes = [50, 62]; // row 0: light (50%), row 1: dark (62%)
      for (let row = 0; row < 2; row++) {
        const lightness = modes[row];
        const cy = row * SPRITE_H + SPRITE_H / 2;
        for (let b = 0; b < HUE_BUCKETS; b++) {
          const cx = b * SPRITE_W + SPRITE_W / 2;
          const color = 'hsl(' + (b * (360 / HUE_BUCKETS)) + ', 95%, ' + lightness + '%)';
          // Soft halo matching original fillRect(-dashW, -dashH * 1.1, dashW * 2, dashH * 2.2)
          atlasCtx.globalAlpha = 0.3;
          atlasCtx.fillStyle = color;
          atlasCtx.fillRect(cx - BASE_DASH_W, cy - BASE_DASH_H * 1.1, BASE_DASH_W * 2, BASE_DASH_H * 2.2);
          // Crisp capsule body matching original roundRect
          atlasCtx.globalAlpha = 1;
          const x = cx - BASE_DASH_W / 2;
          const y = cy - BASE_DASH_H / 2;
          const r = Math.min(BASE_DASH_H * 0.5, BASE_DASH_W * 0.25);
          atlasCtx.beginPath();
          if (atlasCtx.roundRect) {
            atlasCtx.roundRect(x, y, BASE_DASH_W, BASE_DASH_H, r);
          } else {
            atlasCtx.moveTo(x + r, y);
            atlasCtx.lineTo(x + BASE_DASH_W - r, y);
            atlasCtx.quadraticCurveTo(x + BASE_DASH_W, y, x + BASE_DASH_W, y + r);
            atlasCtx.lineTo(x + BASE_DASH_W, y + BASE_DASH_H - r);
            atlasCtx.quadraticCurveTo(x + BASE_DASH_W, y + BASE_DASH_H, x + BASE_DASH_W - r, y + BASE_DASH_H);
            atlasCtx.lineTo(x + r, y + BASE_DASH_H);
            atlasCtx.quadraticCurveTo(x, y + BASE_DASH_H, x, y + BASE_DASH_H - r);
            atlasCtx.lineTo(x, y + r);
            atlasCtx.quadraticCurveTo(x, y, x + r, y);
          }
          atlasCtx.closePath();
          atlasCtx.fill();
        }
      }
    }

    // Fast 32-bit integer hash noise (~8x faster than Math.sin per grid corner)
    function noise2D(ix, iy) {
      let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) * 4.656612875e-10 - 1;
    }
    function smoothNoise(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const n00 = noise2D(ix, iy), n10 = noise2D(ix + 1, iy);
      const n01 = noise2D(ix, iy + 1), n11 = noise2D(ix + 1, iy + 1);
      return n00 * (1 - sx) * (1 - sy) + n10 * sx * (1 - sy) + n01 * (1 - sx) * sy + n11 * sx * sy;
    }
    function smoothstep(edge0, edge1, x) {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      pixelRatio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      initSetup();
    }

    function initSetup() {
      particles = [];
      const spacing = 62;
      const cols = Math.ceil(width / spacing);
      const rows = Math.ceil(height / spacing);
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const homeX = i * spacing + (Math.random() - 0.5) * spacing * 0.8;
          const homeY = j * spacing + (Math.random() - 0.5) * spacing * 0.8;
          if (homeX < 0 || homeX > width || homeY < 0 || homeY > height) continue;
          particles.push({
            homeX: homeX,
            homeY: homeY,
            x: homeX,
            y: homeY,
            scale: 0,
            targetScale: 0,
            seed: Math.random(),
            noisePhase: Math.random() * 100,
            baseScale: 0
          });
        }
      }
    }

    let ringX = 0, ringY = 0;
    let mouseX = 0, mouseY = 0;
    let mouseInside = false;
    let time = 0;

    function onPointerMove(event) {
      mouseX = event.clientX;
      mouseY = event.clientY;
      mouseInside = true;
    }
    function onPointerLeave() {
      mouseInside = false;
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    let resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resize();
        frameInterval = particleFrameInterval();
      }, 180);
    });
    resize();
    ringX = width / 2;
    ringY = height / 2;
    mouseX = ringX;
    mouseY = ringY;

    let lastFrameTs = 0;
    let lastRenderTs = -1000;
    // Frame budget: theme config `particle_frame_rate` decides whether the
    // dust is capped. auto = 30fps above ~1080p, where the per-frame cost is
    // raster-bound and soft dust at 30fps looks identical; unlimited = every
    // animation frame (display refresh rate).
    const unlimitedParticleRate =
      document.body.dataset.particleFrameRate !== 'auto';
    const particleFrameInterval = () => {
      if (unlimitedParticleRate) return 0;
      return 1000 / 30;
    };
    let frameInterval = particleFrameInterval();
    // Scrolling already invalidates every backdrop-filter on the page; the
    // field is fixed and purely decorative, so freeze it mid-scroll.
    let isScrolling = false;
    let scrollIdleTimer = null;

    window.addEventListener('scroll', function () {
      isScrolling = true;
      if (scrollIdleTimer) clearTimeout(scrollIdleTimer);
      scrollIdleTimer = setTimeout(function () { isScrolling = false; }, 160);
    }, { passive: true });

    function animateParticles(ts) {
      if (!window.themeParticlesEnabled || document.hidden) {
        if (particlesAnimFrame) {
          cancelAnimationFrame(particlesAnimFrame);
          particlesAnimFrame = null;
        }
        return;
      }

      if (isScrolling || (frameInterval && ts !== undefined && ts - lastRenderTs < frameInterval - 2)) {
        particlesAnimFrame = requestAnimationFrame(animateParticles);
        return;
      }
      lastRenderTs = ts === undefined ? lastRenderTs : ts;

      ctx.clearRect(0, 0, width, height);
      // Simulation runs on a real time base so motion is identical at any
      // frame rate (throttled tabs, skipped frames, slow GPUs).
      const dt = lastFrameTs ? Math.min(Math.max((ts - lastFrameTs) / 1000, 0.001), 0.05) : 0.016;
      lastFrameTs = ts;
      time += dt;

      const isLight = document.body.dataset.currentColorScheme === 'light';
      // Per-60fps-frame factors 0.03 / 0.015 converted to rate form.
      const lerpFactor = 1 - Math.exp(-(mouseInside ? 1.9 : 0.94) * dt);
      const scaleLerp = 1 - Math.exp(-3.2 * dt);
      const noiseOffX = Math.sin(time * 0.66 + 94.234) * 15;
      const noiseOffY = Math.cos(time * 0.75 + 21.028) * 10;
      const targetRingX = mouseInside ? mouseX + noiseOffX : width / 2 + noiseOffX * 3;
      const targetRingY = mouseInside ? mouseY + noiseOffY : height / 2 + noiseOffY * 2;
      ringX += (targetRingX - ringX) * lerpFactor;
      ringY += (targetRingY - ringY) * lerpFactor;

      const radiusState = (smoothNoise(time * 0.15, 123.45) + 1) * 0.5;
      const radiusFactor = smoothstep(0.3, 0.7, radiusState);
      const maxRadius = Math.max(500, Math.min(width, height) * 0.45);
      const minRadius = 400;
      const currentBaseRadius = minRadius + (maxRadius - minRadius) * radiusFactor;
      const ringRadius = currentBaseRadius + Math.sin(time * 1.5) * (5 * radiusFactor);
      const ringWidth = Math.max(30, currentBaseRadius * 0.7);
      const ringWidth2 = Math.max(12, currentBaseRadius * 0.3);
      const t1Min = ringRadius - ringWidth * 2;
      const t1Max = ringRadius + ringWidth;
      const t2Min = ringRadius - ringWidth2 * 2;
      const t2Max = ringRadius + ringWidth2;
      const sy = isLight ? 0 : SPRITE_H;
      const t02 = time * 0.2;
      const t03 = time * 0.3;
      const t035 = time * 0.35;
      const t025 = time * 0.25;
      const t085 = time * 0.85;
      const t20 = time * 2;
      const t15 = time * 1.5;
      const t40 = time * 4;
      const tHue = time * 40;
      const invBaseDash = 1 / BASE_DASH_W;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const hx = p.homeX;
        const hy = p.homeY;
        const dx = hx - ringX;
        const dy = hy - ringY;
        const realDist = Math.sqrt(dx * dx + dy * dy);
        const shapeNoise = smoothNoise(hx * 0.003 - t02, hy * 0.003 + t03) * 60;
        const dist = realDist + shapeNoise;

        const t1Rise = smoothstep(t1Min, ringRadius, dist);
        const t1Fall = smoothstep(ringRadius, t1Max, dist);
        const t2Rise = smoothstep(t2Min, ringRadius, dist);
        const t2Fall = smoothstep(ringRadius, t2Max, dist);
        const d2 = t2Rise - t2Fall;
        const d1 = t1Rise - t1Fall;
        let outerRing = d1 * d1 * 0.4 + d2 * d2 * d2 * 0.6;
        const innerFill = smoothstep(ringRadius, 0, dist) * 0.15;
        const baseT = outerRing + innerFill * 2.0;
        const smoothBreath = (Math.sin(realDist * 0.02 - t40) + 1) * 0.5;
        outerRing *= (1.6 + smoothBreath * 0.1);
        let t = outerRing + innerFill;
        const bgNoise = smoothNoise(hx * 0.003, hy * 0.003 + t025);
        const bgTerm = (bgNoise + 1.5) * 0.5;
        t += bgTerm * bgTerm * 0.15;

        p.targetScale = t;
        p.scale += (p.targetScale - p.scale) * scaleLerp;
        p.baseScale += (baseT - p.baseScale) * scaleLerp;

        const size = p.scale * 12;
        if (size < 0.15) continue;

        const alpha = Math.min(1, smoothstep(0.005, 0.1, p.baseScale));
        if (alpha < 0.02) continue;

        const noiseX = smoothNoise(hx * 0.005 + 18.49, hy * 0.005 + t035) * 8;
        const noiseY = smoothNoise(hx * 0.005 + 50.90, hy * 0.005 + t035) * 8;
        const distFactor = dist < 100 ? dist * 0.01 : 1;
        const sinX = Math.sin(hx * 0.02 + t20) * 3 * distFactor;
        const sinY = Math.cos(hy * 0.02 + t15) * 3 * distFactor;

        let pushX = 0, pushY = 0;
        if (dist > 1 && outerRing > 0.01) {
          const pullForce = -(dist - ringRadius) * outerRing * 0.04;
          const invDist = 1 / dist;
          pushX = dx * invDist * pullForce;
          pushY = dy * invDist * pullForce;
        }

        const finalX = hx + noiseX + sinX + pushX;
        const finalY = hy + noiseY + sinY + pushY;
        const angleToRing = Math.atan2(dy, dx);
        const noiseAngle = smoothNoise(hx * 0.01 + 18.49, hy * 0.01 + t085) * 0.3;
        const dashAngle = angleToRing + noiseAngle + (dist > ringRadius ? 0.15 : -0.15);

        const hue = (dist * 0.3 - tHue + p.noisePhase) % 360;
        const drawAlpha = Math.min(0.85, Math.max(alpha, 0.22));

        const cosA = Math.cos(dashAngle);
        const sinA = Math.sin(dashAngle);
        const m0 = cosA * pixelRatio;
        const m1 = sinA * pixelRatio;
        ctx.setTransform(m0, m1, -m1, m0, finalX * pixelRatio, finalY * pixelRatio);

        const h = hue >= 0 ? hue : hue + 360;
        const bucket = ((h * HUE_BUCKETS) / 360) | 0;
        const sx = (bucket % HUE_BUCKETS) * SPRITE_W;
        const scaleRatio = size * invBaseDash;
        const drawW = SPRITE_W * scaleRatio;
        const drawH = SPRITE_H * scaleRatio;

        ctx.globalAlpha = drawAlpha;
        ctx.drawImage(spriteAtlas, sx, sy, SPRITE_W, SPRITE_H, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      }

      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.globalAlpha = 1;
      particlesAnimFrame = requestAnimationFrame(animateParticles);
    }

    let storedParticlesEnabled = null;
    try {
      storedParticlesEnabled = localStorage.getItem('particles_enabled');
    } catch (err) {}

    const isSmallViewport = window.matchMedia('(max-width: 768px)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.themeParticlesEnabled = storedParticlesEnabled === null
      ? !isSmallViewport && !prefersReducedMotion
      : storedParticlesEnabled !== 'false';

    const particleToggle = document.getElementById('theme-particle-toggle');

    function updateParticleToggle() {
      if (!particleToggle) return;
      particleToggle.innerHTML = window.themeParticlesEnabled
        ? '<i class="bi bi-stars" aria-hidden="true"></i>'
        : '<i class="bi bi-star" aria-hidden="true"></i>';
      particleToggle.setAttribute('aria-pressed', String(window.themeParticlesEnabled));
      particleToggle.classList.toggle('active', window.themeParticlesEnabled);
      document.body.classList.toggle('particles-on', window.themeParticlesEnabled);
    }

    function stopParticles() {
      if (particlesAnimFrame) {
        cancelAnimationFrame(particlesAnimFrame);
        particlesAnimFrame = null;
      }
      ctx.clearRect(0, 0, width, height);
      canvas.style.visibility = 'hidden';
    }

    function startParticles() {
      if (!window.themeParticlesEnabled || document.hidden) return;
      canvas.style.visibility = 'visible';
      if (particlesAnimFrame) return;
      animateParticles();
    }

    if (particleToggle) {
      updateParticleToggle();
      particleToggle.addEventListener('click', function () {
        window.themeParticlesEnabled = !window.themeParticlesEnabled;
        try {
          localStorage.setItem('particles_enabled', String(window.themeParticlesEnabled));
        } catch (err) {}
        updateParticleToggle();
        if (window.themeParticlesEnabled) startParticles();
        else stopParticles();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopParticles();
      else startParticles();
    });

    updateParticleToggle();
    if (window.themeParticlesEnabled) startParticles();
    else stopParticles();
  }

  function initPostCards() {
    const cards = document.querySelectorAll('[data-post-card]');
    if (!cards.length) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canTilt = !prefersReducedMotion && window.matchMedia('(pointer: fine)').matches;

    cards.forEach(card => {
      let frame = null;
      let targetX = 50;
      let targetY = 35;
      let currentX = 50;
      let currentY = 35;
      let targetRx = 0;
      let targetRy = 0;
      let currentRx = 0;
      let currentRy = 0;
      let hovering = false;

      function render() {
        currentX += (targetX - currentX) * 0.16;
        currentY += (targetY - currentY) * 0.16;
        currentRx += (targetRx - currentRx) * 0.14;
        currentRy += (targetRy - currentRy) * 0.14;

        card.style.setProperty('--mx', currentX.toFixed(2) + '%');
        card.style.setProperty('--my', currentY.toFixed(2) + '%');

        if (canTilt) {
          card.style.setProperty('--rx', currentRx.toFixed(3) + 'deg');
          card.style.setProperty('--ry', currentRy.toFixed(3) + 'deg');
        }

        const stillMoving =
          Math.abs(targetX - currentX) > 0.05 ||
          Math.abs(targetY - currentY) > 0.05 ||
          Math.abs(targetRx - currentRx) > 0.01 ||
          Math.abs(targetRy - currentRy) > 0.01;

        if (stillMoving) frame = requestAnimationFrame(render);
        else frame = null;
      }

      function ensureFrame() {
        if (!frame) frame = requestAnimationFrame(render);
      }

      card.addEventListener('pointerenter', () => {
        hovering = true;
        ensureFrame();
      });

      card.addEventListener('pointermove', event => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        targetX = px * 100;
        targetY = py * 100;
        if (canTilt) {
          targetRy = (px - 0.5) * 6;
          targetRx = (0.5 - py) * 4.5;
        }
        ensureFrame();
      }, { passive: true });

      card.addEventListener('pointerleave', () => {
        hovering = false;
        targetX = 50;
        targetY = 35;
        targetRx = 0;
        targetRy = 0;
        ensureFrame();
      });
    });
  }


  // Homepage seam split — continuous rAF driver (does not depend on scroll events).
  // Writes --hero-split on .hero-reveal--split; CSS applies the panel transforms.
  function initHeroSplitReveal() {
    const reveal = document.querySelector('.hero-reveal--split, .hero-reveal');
    const hero = document.getElementById('hero-interactive');
    if (!reveal || !hero) return;
    if (!hero.classList.contains('exit-while-scroll') && !reveal.classList.contains('hero-reveal--split')) {
      return;
    }

    // NOTE: do NOT early-return on prefers-reduced-motion.
    // The seam split is the homepage's core scroll interaction; Windows often
    // enables "reduce motion" globally and was completely killing this effect.
    // Entrance fades / particles still respect reduced-motion elsewhere.

    const left = hero.querySelector('.hero-panel--left');
    const right = hero.querySelector('.hero-panel--right');
    if (!left || !right) return;

    // Article list sits behind the sticky cover; keep it hidden until the seam opens
    const feed = reveal.nextElementSibling && reveal.nextElementSibling.classList.contains('home-container')
      ? reveal.nextElementSibling
      : document.querySelector('.home-container');

    reveal.classList.add('hero-reveal--split');
    reveal.classList.add('is-js-split');
    // Sticky cover sits above the feed — never let the wrapper eat clicks.
    reveal.style.pointerEvents = 'none';
    if (feed) {
      feed.classList.add('home-container--under-hero');
      feed.style.opacity = '0';
      feed.style.visibility = 'hidden';
      feed.style.pointerEvents = 'none';
      feed.style.filter = 'none';
      feed.style.transform = 'none';
    }

    const MAX_TRAVEL = 112; // percent — enough overshoot to clear both panels
    const FOLLOW_RATE = 12; // exponential response; about 95% settled in 250ms
    const MAX_FRAME_SECONDS = 1 / 20;
    const SETTLE_EPSILON = 0.0002;
    let raf = 0;
    let renderedProgress = 0;
    let lastAppliedOpen = -1;
    let lastFrameTime = 0;
    let running = true;
    let scrubbing = false;
    let lastLeft = null;
    let lastRight = null;
    let lastFeedOpacity = null;
    let lastFeedVisible = null;
    let lastFeedInteractive = null;

    function clamp01(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }

    function easeScroll(t) {
      // Spatial easing shapes the runway; temporal damping below absorbs wheel steps.
      return t * t * (3 - 2 * t);
    }

    function dampProgress(current, target, frameSeconds) {
      const response = 1 - Math.exp(-FOLLOW_RATE * frameSeconds);
      return current + (target - current) * response;
    }

    function scrollY() {
      // Prefer Lenis virtual scroll value when present
      if (window.lenis && typeof window.lenis.scroll === 'number') {
        return window.lenis.scroll;
      }
      return window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    }

    // Runway length is layout-dependent but stable between resizes; reading
    // offsetHeight every frame forced a synchronous layout per frame.
    let pinDistance = 0;

    function measurePin() {
      const measured = reveal.offsetHeight - hero.offsetHeight;
      pinDistance = measured > 40 ? measured : Math.max(1, window.innerHeight * 1.35);
    }

    function readProgress() {
      if (!pinDistance) measurePin();
      return clamp01(scrollY() / pinDistance);
    }

    function apply(progress) {
      const open = easeScroll(progress); // 0..1
      if (Math.abs(open - lastAppliedOpen) < SETTLE_EPSILON) return;
      lastAppliedOpen = open;

      // Inline transforms on the panels themselves: a custom property set on
      // .hero-reveal is inherited and forces a style recalc of the whole hero
      // subtree every frame (~6ms at 2K). A transform change only dirties the
      // panel it belongs to, and target values are cached so identical frames
      // never touch the CSSOM.
      const dist = open * MAX_TRAVEL;
      const l = (-dist).toFixed(2) + '%';
      const r = dist.toFixed(2) + '%';
      if (l !== lastLeft) {
        left.style.transform = 'translate3d(' + l + ', 0, 0)';
        lastLeft = l;
      }
      if (r !== lastRight) {
        right.style.transform = 'translate3d(' + r + ', 0, 0)';
        lastRight = r;
      }

      // Promote the big layers only while the gesture is actually moving;
      // holding them permanently starves the compositor on 2K+ screens.
      const nowScrubbing = open > 0.001 && open < 0.999;
      if (nowScrubbing !== scrubbing) {
        scrubbing = nowScrubbing;
        reveal.classList.toggle('hero-reveal--scrubbing', scrubbing);
        if (feed) feed.classList.toggle('home-container--scrubbing', scrubbing);
      }

      if (feed) {
        // Reveal through opacity only. Filtering this large container every frame
        // adds compositor work and makes wheel-driven motion visibly uneven.
        // open 0    → hidden
        // open 0.05 → faint peek in the gap
        // open 0.45 → readable
        // open 0.67 → solid
        let feedOpacity = 0;
        if (open > 0.05) {
          const t = clamp01((open - 0.05) / 0.62);
          feedOpacity = 1 - Math.pow(1 - t, 1.45);
        }

        // 1% opacity steps are invisible but cut the per-frame write rate to
        // roughly the number of visible levels in the curve.
        const quantized = Math.round(feedOpacity * 100) / 100;
        if (quantized !== lastFeedOpacity) {
          feed.style.opacity = quantized.toFixed(2);
          lastFeedOpacity = quantized;

          const visible = quantized >= 0.01;
          if (visible !== lastFeedVisible) {
            feed.style.visibility = visible ? 'visible' : 'hidden';
            lastFeedVisible = visible;
          }

          const interactive = quantized >= 0.18;
          if (interactive !== lastFeedInteractive) {
            feed.style.pointerEvents = interactive ? 'auto' : 'none';
            lastFeedInteractive = interactive;
          }
        }
      }

    }

    function syncToScroll() {
      measurePin();
      renderedProgress = readProgress();
      lastAppliedOpen = -1;
      lastFrameTime = 0;
      apply(renderedProgress);
    }

    let inView = true;

    function frame(timestamp) {
      if (!running || !inView) {
        raf = 0;
        return;
      }
      const targetProgress = readProgress();
      const frameSeconds = lastFrameTime
        ? Math.min(Math.max((timestamp - lastFrameTime) / 1000, 0), MAX_FRAME_SECONDS)
        : 1 / 60;
      lastFrameTime = timestamp;
      renderedProgress = dampProgress(renderedProgress, targetProgress, frameSeconds);
      const settled = Math.abs(targetProgress - renderedProgress) < SETTLE_EPSILON;
      if (settled) {
        renderedProgress = targetProgress;
      }
      apply(renderedProgress);
      if (settled) {
        raf = 0;
        lastFrameTime = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!inView) return;
      if (raf) return;
      lastFrameTime = 0;
      running = true;
      raf = requestAnimationFrame(frame);
    }

    function start() {
      inView = true;
      const targetProgress = readProgress();
      if (Math.abs(targetProgress - renderedProgress) > 0.5) {
        renderedProgress = targetProgress;
        lastAppliedOpen = -1;
        apply(renderedProgress);
      }
      wake();
    }

    function stop() {
      inView = false;
      running = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      lastFrameTime = 0;
    }

    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('wheel', wake, { passive: true });
    window.addEventListener('touchmove', wake, { passive: true });

    // Pause when hero runway is far off-screen to save CPU
    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(function (entries) {
        if (entries[0] && entries[0].isIntersecting) start();
        else {
          // one last apply so end state is correct, then stop
          syncToScroll();
          stop();
        }
      }, { rootMargin: '20% 0px' });
      io.observe(reveal);
    }

    window.addEventListener('resize', function () {
      syncToScroll();
    }, { passive: true });

    syncToScroll();
    start();
    window.addEventListener('load', function () {
      syncToScroll();
      start();
    }, { once: true });
  }

  function initAnchorScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      if (anchor.id === 'skip-to-content' || anchor.closest('.toc') || anchor.closest('.toc-sidebar') || anchor.classList.contains('toc-link')) {
        return;
      }

      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (!href || href === '#') return;
        e.preventDefault();
        try {
          const target = document.getElementById(href.substring(1));
          if (!target) return;
          const offset = window.innerHeight * 0.1;
          const top = target.getBoundingClientRect().top + window.scrollY - offset;
          if (typeof window.themeSmoothScrollTo === 'function') window.themeSmoothScrollTo(top);
          else window.scrollTo({ top, behavior: 'smooth' });
        } catch (err) {
          console.error('Scroll error:', err);
        }
      });
    });
  }

  function boot() {
    initSiteParticles();
    initHeroInteraction();
    initPostCards();
    initHeroSplitReveal();
    initAnchorScroll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.addEventListener('load', () => {
    document.body.classList.add('loaded');
  });
})();
