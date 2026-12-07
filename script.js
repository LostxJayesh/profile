(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reducedMotionQuery.matches;

  const scrollProgressEl = document.getElementById('scrollProgress');
  const headerEl = document.querySelector('.site-header');
  const spiderThreadPathEl = document.getElementById('spiderThreadPath');
  const spiderRigEl = document.getElementById('spiderRig');
  const crawlingSpidersEl = document.getElementById('crawlingSpiders');
  const socialCards = document.querySelectorAll('.social-card');
  const canvas = document.getElementById('webCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const poolCanvas = document.getElementById('sharkPoolCanvas');
  const poolCtx = poolCanvas ? poolCanvas.getContext('2d') : null;
  const heroSectionEl = document.getElementById('hero');
  const heroContentEl = document.querySelector('.hero-content');
  const marqueeShiftEl = document.getElementById('marqueeShift');
  const aboutSectionEl = document.getElementById('about');
  const aboutStoryEl = document.querySelector('.about-story');
  const rightNowCardEl = document.querySelector('.right-now-card');
  const projectRowInners = document.querySelectorAll('.project-row-inner');
  const contactSectionEl = document.getElementById('contact');
  const contactGlowEl = document.querySelector('.contact-glow');
  const navLinks = document.querySelectorAll('.site-nav .nav-link');
  const trackedSections = ['about', 'work', 'contact']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  /* --------------------------------------------------------------------------
     Scroll State & UI Indicators (F3 Progress Bar + F4 Hanging Spider)
     -------------------------------------------------------------------------- */
  const state = {
    scrollY: window.scrollY || 0,
    progress: 0,
    velocity: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    mouseX: 0,
    mouseY: 0,
    width: 0,
    height: 0,
    dpr: 1,
    needsDraw: true,
    lastFrameTime: 0
  };

  function getMaxScroll() {
    return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  /* --------------------------------------------------------------------------
     Elastic Hanging Spider Physics (Pullable Thread & Bounce)
     -------------------------------------------------------------------------- */
  const spider = {
    anchorX: 0,
    anchorY: 68,
    restX: 0,
    restY: 96,
    x: 0,
    y: 96,
    vx: 0,
    vy: 0,
    dragging: false,
    dragPointerId: null,
    dragStartX: 0,
    dragStartY: 0,
    movedDuringDrag: false,
    bounceTimeout: null,
    initialized: false
  };

  function computeSpiderRestTarget() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const headerH = headerEl ? headerEl.offsetHeight : vw <= 760 ? 62 : 68;
    const rightMargin = vw <= 760 ? 22 : Math.min(48, Math.max(28, vw * 0.028));
    const rigH = spiderRigEl ? spiderRigEl.offsetHeight || 38 : 38;

    spider.anchorX = vw - rightMargin;
    spider.anchorY = headerH;
    spider.restX = spider.anchorX;

    const minY = headerH + 22;
    const maxY = Math.max(minY, vh - rigH - 18);
    spider.restY = minY + (maxY - minY) * state.progress;

    if (!spider.initialized) {
      spider.x = spider.restX;
      spider.y = spider.restY;
      spider.initialized = true;
    }
  }

  function renderSpiderAndThread() {
    if (!spiderRigEl || !spiderThreadPathEl) return;

    const rigW = spiderRigEl.offsetWidth || 32;
    const attachX = spider.x;
    const attachY = spider.y + 8;

    const dx = attachX - spider.anchorX;
    const dy = Math.max(12, attachY - spider.anchorY);
    const midX = (spider.anchorX + attachX) * 0.5 - spider.vx * 0.025;
    const midY = (spider.anchorY + attachY) * 0.5 + Math.min(18, Math.abs(dx) * 0.08);

    spiderThreadPathEl.setAttribute(
      'd',
      `M ${spider.anchorX.toFixed(1)} ${spider.anchorY.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${attachX.toFixed(1)} ${attachY.toFixed(1)}`
    );

    const threadAngle = Math.atan2(dx, dy) * (180 / Math.PI);
    const swingAngle = prefersReducedMotion
      ? 0
      : Math.max(-32, Math.min(32, -threadAngle * 0.65 + spider.vx * 0.04));

    spiderRigEl.style.transform = `translate3d(${(spider.x - rigW * 0.5).toFixed(1)}px, ${spider.y.toFixed(1)}px, 0) rotate(${swingAngle.toFixed(2)}deg)`;
  }

  function triggerSpiderBounce(impulseX = 0, impulseY = 360) {
    if (prefersReducedMotion || !spiderRigEl) return;
    spider.vy += impulseY;
    spider.vx += impulseX || (Math.random() > 0.5 ? 180 : -180);
    spiderRigEl.classList.add('is-bouncing');
    clearTimeout(spider.bounceTimeout);
    spider.bounceTimeout = setTimeout(() => {
      spiderRigEl.classList.remove('is-bouncing');
    }, 650);
  }

  function updateSpiderPhysics(dt) {
    if (!spiderRigEl) return;

    if (prefersReducedMotion) {
      spider.x = spider.restX;
      spider.y = spider.restY;
      spider.vx = 0;
      spider.vy = 0;
      renderSpiderAndThread();
      return;
    }

    if (!spider.dragging) {
      // Damped spring back to scroll-based resting point
      const stiffness = 130;
      const damping = 7.5;
      const ax = (spider.restX - spider.x) * stiffness - spider.vx * damping;
      const ay = (spider.restY - spider.y) * stiffness - spider.vy * damping;

      spider.vx += ax * dt;
      spider.vy += ay * dt;
      spider.x += spider.vx * dt;
      spider.y += spider.vy * dt;
    }

    renderSpiderAndThread();
  }

  if (spiderRigEl) {
    spiderRigEl.addEventListener('pointerdown', (event) => {
      if (prefersReducedMotion) return;
      event.preventDefault();
      spider.dragging = true;
      spider.dragPointerId = event.pointerId;
      spider.dragStartX = event.clientX;
      spider.dragStartY = event.clientY;
      spider.movedDuringDrag = false;
      spider.vx = 0;
      spider.vy = 0;
      spiderRigEl.classList.add('is-dragging');
      spiderRigEl.setPointerCapture(event.pointerId);
    });

    spiderRigEl.addEventListener('pointermove', (event) => {
      if (!spider.dragging || event.pointerId !== spider.dragPointerId) return;
      const moveDist = Math.hypot(
        event.clientX - spider.dragStartX,
        event.clientY - spider.dragStartY
      );
      if (moveDist > 5) {
        spider.movedDuringDrag = true;
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const clampedX = Math.max(24, Math.min(vw - 18, event.clientX));
      const clampedY = Math.max(spider.anchorY + 12, Math.min(vh - 42, event.clientY - 14));

      spider.vx = (clampedX - spider.x) * 14;
      spider.vy = (clampedY - spider.y) * 14;
      spider.x = clampedX;
      spider.y = clampedY;
    });

    function releaseSpider(event) {
      if (!spider.dragging || event.pointerId !== spider.dragPointerId) return;
      spider.dragging = false;
      spiderRigEl.classList.remove('is-dragging');
      if (spiderRigEl.hasPointerCapture(event.pointerId)) {
        spiderRigEl.releasePointerCapture(event.pointerId);
      }
      if (!spider.movedDuringDrag) {
        triggerSpiderBounce();
      }
    }

    spiderRigEl.addEventListener('pointerup', releaseSpider);
    spiderRigEl.addEventListener('pointercancel', releaseSpider);

    spiderRigEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        triggerSpiderBounce();
      }
    });
  }

  function updateScrollIndicators(scrollY, velocity = 0) {
    state.scrollY = scrollY;
    const maxScroll = getMaxScroll();
    const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
    state.progress = progress;
    state.velocity = velocity;

    if (scrollProgressEl) {
      scrollProgressEl.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    computeSpiderRestTarget();
    if (!spider.dragging && !prefersReducedMotion) {
      // Subtle swing impulse from scroll speed
      spider.vx -= Math.max(-180, Math.min(180, velocity * 1.1));
    }

    state.needsDraw = true;
  }

  /* --------------------------------------------------------------------------
     Lenis Smooth Scroll Initialization & Fallback (F1, F2)
     -------------------------------------------------------------------------- */
  let lenis = null;

  function initLenis() {
    if (prefersReducedMotion || typeof window.Lenis !== 'function') {
      return;
    }

    lenis = new window.Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4
    });

    lenis.on('scroll', ({ scroll, velocity }) => {
      updateScrollIndicators(scroll, velocity);
    });
  }

  // Smooth anchor scrolling via Lenis (or native fallback)
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;

      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      event.preventDefault();

      if (lenis && !prefersReducedMotion) {
        const headerOffset = targetId === '#hero' ? 0 : -(headerEl ? headerEl.offsetHeight - 1 : 64);
        lenis.scrollTo(targetEl, { offset: headerOffset });
      } else {
        targetEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start'
        });
      }
    });
  });

  // Fallback native scroll listener (runs when Lenis is unavailable or reduced motion is on)
  window.addEventListener(
    'scroll',
    () => {
      if (!lenis) {
        const currentY = window.scrollY || window.pageYOffset || 0;
        const deltaVelocity = (currentY - state.scrollY) * 0.45;
        updateScrollIndicators(currentY, deltaVelocity);
      }
    },
    { passive: true }
  );

  /* --------------------------------------------------------------------------
     Lenis Whole-Site Scroll Effects (Parallax, Velocity Skew, Reveals, Nav)
     -------------------------------------------------------------------------- */
  const lenisFx = {
    smoothVelocity: 0,
    marqueeX: 0
  };

  function initScrollReveals() {
    const revealEls = document.querySelectorAll('[data-reveal]');
    if (revealEls.length === 0) return;

    document.documentElement.classList.add('reveal-ready');

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  }

  function updateActiveNavLink() {
    if (navLinks.length === 0 || trackedSections.length === 0) return;
    const probeY = window.innerHeight * 0.4;
    let activeId = '';

    for (const sec of trackedSections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom >= 80) {
        activeId = sec.id;
      }
    }

    navLinks.forEach((link) => {
      const href = link.getAttribute('href');
      link.classList.toggle('is-active', Boolean(activeId && href === `#${activeId}`));
    });
  }

  function resetLenisEffects() {
    lenisFx.smoothVelocity = 0;
    lenisFx.marqueeX = 0;
    if (heroContentEl) {
      heroContentEl.style.transform = '';
      heroContentEl.style.opacity = '';
    }
    if (marqueeShiftEl) marqueeShiftEl.style.transform = '';
    if (aboutStoryEl) aboutStoryEl.style.transform = '';
    if (rightNowCardEl) rightNowCardEl.style.transform = '';
    projectRowInners.forEach((row) => {
      row.style.transform = '';
    });
    if (contactGlowEl) {
      contactGlowEl.style.setProperty('--glow-scale', '1');
    }
  }

  function updateLenisEffects(dt) {
    updateActiveNavLink();

    if (prefersReducedMotion) {
      resetLenisEffects();
      return;
    }

    // Smooth Lenis velocity for organic kinetic response
    lenisFx.smoothVelocity += (state.velocity - lenisFx.smoothVelocity) * Math.min(1, dt * 8);
    if (!lenis) {
      state.velocity *= 0.88;
    }

    const vh = Math.max(1, window.innerHeight);

    // 1. Hero scroll-out parallax
    if (heroSectionEl && heroContentEl) {
      const heroH = Math.max(1, heroSectionEl.offsetHeight);
      const heroProgress = Math.min(1, Math.max(0, state.scrollY / (heroH * 0.85)));
      const liftY = heroProgress * -42;
      const fade = 1 - heroProgress * 0.55;
      heroContentEl.style.transform = `translate3d(0, ${liftY.toFixed(1)}px, 0)`;
      heroContentEl.style.opacity = fade.toFixed(3);
    }

    // 2. Skills strip velocity surge
    if (marqueeShiftEl) {
      const surge = Math.max(-180, Math.min(180, lenisFx.smoothVelocity * 4.5));
      lenisFx.marqueeX += (surge - lenisFx.marqueeX) * Math.min(1, dt * 6);
      marqueeShiftEl.style.transform = `translate3d(${(-lenisFx.marqueeX).toFixed(1)}px, 0, 0)`;
    }

    // 3. About differential parallax (desktop two-column layout only)
    if (aboutSectionEl && aboutStoryEl && rightNowCardEl) {
      if (window.innerWidth > 760) {
        const rect = aboutSectionEl.getBoundingClientRect();
        const centerOffset = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
        const clamped = Math.max(-1, Math.min(1, centerOffset));
        aboutStoryEl.style.transform = `translate3d(0, ${(clamped * 14).toFixed(1)}px, 0)`;
        rightNowCardEl.style.transform = `translate3d(0, ${(clamped * -22).toFixed(1)}px, 0)`;
      } else {
        aboutStoryEl.style.transform = '';
        rightNowCardEl.style.transform = '';
      }
    }

    // 4. Work project rows velocity skew
    if (projectRowInners.length > 0) {
      const skew = Math.max(-1.4, Math.min(1.4, lenisFx.smoothVelocity * 0.045));
      const skewTransform = Math.abs(skew) < 0.015 ? '' : `skewY(${skew.toFixed(2)}deg)`;
      for (const row of projectRowInners) {
        row.style.transform = skewTransform;
      }
    }

    // 5. Contact deep-red glow breathing scale
    if (contactSectionEl && contactGlowEl) {
      const rect = contactSectionEl.getBoundingClientRect();
      const visibility = 1 - Math.min(1, Math.max(0, Math.abs(rect.top + rect.height * 0.5 - vh * 0.5) / vh));
      const glowScale = 0.86 + visibility * 0.34;
      contactGlowEl.style.setProperty('--glow-scale', glowScale.toFixed(3));
    }
  }

  /* --------------------------------------------------------------------------
     Social Card Pointer Spotlight (Spider-Red Glow)
     -------------------------------------------------------------------------- */
  socialCards.forEach((card) => {
    card.addEventListener(
      'pointermove',
      (event) => {
        if (prefersReducedMotion || event.pointerType === 'touch') return;
        const rect = card.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100;
        const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100;
        card.style.setProperty('--mx', `${x.toFixed(1)}%`);
        card.style.setProperty('--my', `${y.toFixed(1)}%`);
      },
      { passive: true }
    );
  });

  /* --------------------------------------------------------------------------
     Little Crawling Spiders Across the Page
     -------------------------------------------------------------------------- */
  const crawlers = [];
  const pointerPos = { x: -9999, y: -9999 };

  function createCrawlerElement(size) {
    const el = document.createElement('div');
    el.className = 'crawler-spider';
    el.innerHTML = `
      <svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="c-legs-a" stroke="#E4202A" stroke-width="1.8" stroke-linecap="round">
          <path d="M13 13L5 7M19 16L27 14M13 19L5 24M18 21L23 28"/>
        </g>
        <g class="c-legs-b" stroke="#E4202A" stroke-width="1.8" stroke-linecap="round">
          <path d="M19 13L27 7M13 16L5 14M19 19L27 24M14 21L9 28"/>
        </g>
        <ellipse cx="16" cy="19.5" rx="3.8" ry="4.4" fill="#000000" stroke="#F3F1EE" stroke-width="1.4"/>
        <circle cx="16" cy="12.5" r="2.8" fill="#E4202A"/>
        <circle cx="14.9" cy="11.4" r="0.7" fill="#F3F1EE"/>
        <circle cx="17.1" cy="11.4" r="0.7" fill="#F3F1EE"/>
      </svg>
    `;
    return el;
  }

  function spawnSilkDrop(x, y) {
    if (!crawlingSpidersEl) return;
    const dot = document.createElement('span');
    dot.className = 'silk-drop';
    dot.style.left = `${x.toFixed(1)}px`;
    dot.style.top = `${y.toFixed(1)}px`;
    crawlingSpidersEl.appendChild(dot);
    setTimeout(() => dot.remove(), 680);
  }

  function pickWaypoint(crawler) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 28;
    // Gently bias toward roaming edges & corners as well as across the page
    if (Math.random() < 0.45) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) {
        crawler.tx = pad + Math.random() * Math.max(40, vw * 0.22);
        crawler.ty = 80 + Math.random() * Math.max(80, vh - 120);
      } else if (edge === 1) {
        crawler.tx = vw - pad - Math.random() * Math.max(40, vw * 0.22);
        crawler.ty = 80 + Math.random() * Math.max(80, vh - 120);
      } else if (edge === 2) {
        crawler.tx = pad + Math.random() * Math.max(80, vw - pad * 2);
        crawler.ty = 80 + Math.random() * 90;
      } else {
        crawler.tx = pad + Math.random() * Math.max(80, vw - pad * 2);
        crawler.ty = Math.max(100, vh - pad - Math.random() * 90);
      }
    } else {
      crawler.tx = pad + Math.random() * Math.max(80, vw - pad * 2);
      crawler.ty = 80 + Math.random() * Math.max(80, vh - 120);
    }
  }

  function startleCrawler(crawler, awayFromX, awayFromY) {
    const dx = crawler.x - awayFromX;
    const dy = crawler.y - awayFromY;
    const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.6;
    const dist = 160 + Math.random() * 140;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    crawler.tx = Math.max(24, Math.min(vw - 24, crawler.x + Math.cos(angle) * dist));
    crawler.ty = Math.max(76, Math.min(vh - 24, crawler.y + Math.sin(angle) * dist));
    crawler.scaredTimer = 1.05;
    crawler.pauseTimer = 0;
    crawler.el.classList.add('is-scared', 'is-walking');
    spawnSilkDrop(crawler.x, crawler.y);
  }

  function clearCrawlers() {
    crawlers.length = 0;
    if (crawlingSpidersEl) {
      crawlingSpidersEl.innerHTML = '';
    }
  }

  function initCrawlers() {
    clearCrawlers();
    if (prefersReducedMotion || !crawlingSpidersEl) return;

    const count = window.innerWidth <= 760 ? 3 : 4;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (let i = 0; i < count; i++) {
      const size = 16 + (i % 3) * 2;
      const el = createCrawlerElement(size);
      const startX = 28 + Math.random() * Math.max(80, vw - 56);
      const startY = 86 + Math.random() * Math.max(80, vh - 120);
      const crawler = {
        el,
        size,
        x: startX,
        y: startY,
        tx: startX,
        ty: startY,
        angle: Math.random() * 360,
        baseSpeed: 38 + Math.random() * 24,
        pauseTimer: Math.random() * 0.8,
        scaredTimer: 0
      };
      pickWaypoint(crawler);

      el.addEventListener('pointerenter', (event) => {
        startleCrawler(crawler, event.clientX, event.clientY);
      });
      el.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
        startleCrawler(crawler, event.clientX, event.clientY);
      });

      crawlingSpidersEl.appendChild(el);
      crawlers.push(crawler);
    }
  }

  function updateCrawlers(dt) {
    if (prefersReducedMotion || crawlers.length === 0) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (const c of crawlers) {
      // Gentle startle if cursor gets close
      if (c.scaredTimer <= 0) {
        const cursorDist = Math.hypot(c.x - pointerPos.x, c.y - pointerPos.y);
        if (cursorDist < 36) {
          startleCrawler(c, pointerPos.x, pointerPos.y);
        }
      }

      if (c.scaredTimer > 0) {
        c.scaredTimer = Math.max(0, c.scaredTimer - dt);
        if (c.scaredTimer === 0) {
          c.el.classList.remove('is-scared');
        }
      }

      if (c.pauseTimer > 0 && c.scaredTimer <= 0) {
        c.pauseTimer -= dt;
        c.el.classList.remove('is-walking');
        if (c.pauseTimer <= 0) {
          pickWaypoint(c);
        }
      } else {
        const dx = c.tx - c.x;
        const dy = c.ty - c.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 10) {
          c.pauseTimer = 0.65 + Math.random() * 1.4;
          c.el.classList.remove('is-walking');
        } else {
          c.el.classList.add('is-walking');
          const speed = c.scaredTimer > 0 ? 195 : c.baseSpeed;
          const step = Math.min(dist, speed * dt);
          c.x = Math.max(18, Math.min(vw - 18, c.x + (dx / dist) * step));
          c.y = Math.max(74, Math.min(vh - 18, c.y + (dy / dist) * step));

          const targetAngle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
          let diff = ((targetAngle - c.angle + 540) % 360) - 180;
          c.angle += diff * Math.min(1, dt * (c.scaredTimer > 0 ? 18 : 7));
        }
      }

      const half = c.size * 0.5;
      c.el.style.transform = `translate3d(${(c.x - half).toFixed(1)}px, ${(c.y - half).toFixed(1)}px, 0) rotate(${c.angle.toFixed(1)}deg)`;
    }
  }

  /* --------------------------------------------------------------------------
     Hero Canvas Spider Web: 14 Spokes, 9 Rings, Curved Sagging Strands (F5)
     -------------------------------------------------------------------------- */
  const SPOKES = 14;
  const RINGS = 9;

  function resizeCanvas() {
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    state.width = Math.max(1, rect.width);
    state.height = Math.max(1, rect.height);
    // Cap DPR at 2 for crisp rendering without stressing low-end mobile GPUs
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    state.needsDraw = true;
  }

  function drawSpiderWeb() {
    if (!ctx || state.width === 0 || state.height === 0) return;

    const w = state.width;
    const h = state.height;
    ctx.clearRect(0, 0, w, h);

    // Anchor web slightly right-of-center on desktop, centered on narrow phones
    const anchorRatioX = w < 760 ? 0.56 : 0.72;
    const anchorRatioY = w < 760 ? 0.36 : 0.44;
    const shiftX = prefersReducedMotion ? 0 : state.mouseX * 26;
    const shiftY = prefersReducedMotion ? 0 : state.mouseY * 20;

    const cx = w * anchorRatioX + shiftX;
    const cy = h * anchorRatioY + shiftY;
    const maxRadius = Math.hypot(w, h) * 0.68;
    const rotation = prefersReducedMotion ? 0 : state.progress * 0.42;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    // Subtle red radial hub glow
    const hubGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, maxRadius * 0.48);
    hubGlow.addColorStop(0, 'rgba(228, 32, 42, 0.16)');
    hubGlow.addColorStop(0.5, 'rgba(110, 10, 16, 0.08)');
    hubGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = hubGlow;
    ctx.beginPath();
    ctx.arc(0, 0, maxRadius * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Precompute spoke angles (slight organic variance per spoke)
    const angles = [];
    for (let i = 0; i < SPOKES; i++) {
      const baseAngle = (i / SPOKES) * Math.PI * 2;
      const offset = Math.sin(i * 2.3) * 0.032;
      angles.push(baseAngle + offset);
    }

    // Draw 14 radial spokes
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(243, 241, 238, 0.14)';
    ctx.beginPath();
    for (let i = 0; i < SPOKES; i++) {
      const a = angles[i];
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * maxRadius, Math.sin(a) * maxRadius);
    }
    ctx.stroke();

    // Draw 9 concentric rings with curved sagging silk strands
    for (let r = 1; r <= RINGS; r++) {
      // Non-linear spacing: tighter near the hub, wider near outer edge
      const t = r / RINGS;
      const radius = maxRadius * Math.pow(t, 1.32);

      // Highlight middle rings subtly in Spider Red
      const isAccentRing = r === 3 || r === 6;
      ctx.strokeStyle = isAccentRing
        ? 'rgba(228, 32, 42, 0.34)'
        : `rgba(243, 241, 238, ${(0.08 + (1 - t) * 0.08).toFixed(3)})`;
      ctx.lineWidth = isAccentRing ? 1.25 : 0.95;

      ctx.beginPath();
      for (let i = 0; i < SPOKES; i++) {
        const a1 = angles[i];
        const a2 = angles[(i + 1) % SPOKES];

        const x1 = Math.cos(a1) * radius;
        const y1 = Math.sin(a1) * radius;
        const x2 = Math.cos(a2) * radius;
        const y2 = Math.sin(a2) * radius;

        // Midpoint pulled inward toward center for authentic curved sagging strand
        const midX = (x1 + x2) * 0.5;
        const midY = (y1 + y2) * 0.5;
        const sagFactor = 0.855 - t * 0.035;
        const ctrlX = midX * sagFactor;
        const ctrlY = midY * sagFactor;

        if (i === 0) {
          ctx.moveTo(x1, y1);
        }
        ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
      }
      ctx.stroke();
    }

    // Center hub node
    ctx.fillStyle = 'rgba(228, 32, 42, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* --------------------------------------------------------------------------
     Mouse / Pointer Parallax Tracking
     -------------------------------------------------------------------------- */
  window.addEventListener(
    'pointermove',
    (event) => {
      if (prefersReducedMotion || event.pointerType === 'touch') return;
      pointerPos.x = event.clientX;
      pointerPos.y = event.clientY;
      const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      state.targetMouseX = nx;
      state.targetMouseY = ny;
      state.needsDraw = true;
    },
    { passive: true }
  );

  /* --------------------------------------------------------------------------
     Interactive 1010 Binary Shark Pool
     -------------------------------------------------------------------------- */
  const pool = {
    width: 0,
    height: 0,
    dpr: 1,
    waterlineY: 64,
    time: 0,
    isVisible: true,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    prevPointerX: 0,
    prevPointerY: 0,
    pointerSpeed: 0,
    bits: [],
    sharks: [],
    baits: [],
    ripples: [],
    particles: []
  };

  function buildBinaryGrid() {
    pool.bits.length = 0;
    const cols = Math.ceil(pool.width / 20) + 1;
    const startY = pool.waterlineY + 12;
    const rows = Math.max(2, Math.floor((pool.height - startY - 8) / 22) + 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pool.bits.push({
          x: c * 20 + (r % 2 === 0 ? 6 : 16),
          y: startY + r * 22,
          bit: (c + r) % 2 === 0 ? '1' : '0',
          phase: c * 0.35 + r * 0.55,
          heat: 0
        });
      }
    }
  }

  function initSharks() {
    if (pool.sharks.length > 0 || pool.width <= 0) return;
    const configs = [
      { scale: 1.08, speed: 84, yRatio: 0.54, heading: 0, phase: 0 },
      { scale: 0.82, speed: 104, yRatio: 0.74, heading: Math.PI, phase: 2.1 },
      { scale: 0.68, speed: 118, yRatio: 0.44, heading: 0.12, phase: 4.2 }
    ];
    configs.forEach((cfg, idx) => {
      const startX = pool.width * (0.2 + idx * 0.3);
      const startY = Math.max(pool.waterlineY + 34, pool.height * cfg.yRatio);
      const facing = Math.cos(cfg.heading) >= 0 ? 1 : -1;
      pool.sharks.push({
        x: startX,
        y: startY,
        heading: cfg.heading,
        speed: cfg.speed,
        vx: Math.cos(cfg.heading) * cfg.speed,
        vy: Math.sin(cfg.heading) * cfg.speed,
        facing,
        bankScale: facing,
        turnRate: 0,
        scale: cfg.scale,
        baseSpeed: cfg.speed,
        phase: cfg.phase,
        orbitDir: idx % 2 === 0 ? 1 : -1,
        dashTimer: 0
      });
    });
  }

  function resizePoolCanvas() {
    if (!poolCanvas || !poolCtx) return;
    const rect = poolCanvas.getBoundingClientRect();
    pool.width = Math.max(1, rect.width);
    pool.height = Math.max(1, rect.height);
    pool.dpr = Math.min(window.devicePixelRatio || 1, 2);
    pool.waterlineY = Math.max(46, Math.round(pool.height * 0.25));

    poolCanvas.width = Math.round(pool.width * pool.dpr);
    poolCanvas.height = Math.round(pool.height * pool.dpr);
    poolCtx.setTransform(pool.dpr, 0, 0, pool.dpr, 0, 0);

    buildBinaryGrid();
    initSharks();
    drawSharkPool();
  }

  function spawnBinarySplash(x, y, count = 12, isBait = false) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const speed = 55 + Math.random() * 115;
      pool.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed * (Math.random() > 0.3 ? 1 : -1),
        vy: Math.sin(angle) * speed,
        bit: Math.random() > 0.5 ? '1' : '0',
        life: 1,
        decay: 0.8 + Math.random() * 0.7
      });
    }

    if (isBait) {
      pool.ripples.push({
        x,
        y: Math.max(pool.waterlineY + 8, y),
        radius: 6,
        maxRadius: 110,
        alpha: 0.9
      });

      const baitCount = 3;
      for (let b = 0; b < baitCount; b++) {
        pool.baits.push({
          x: Math.max(24, Math.min(pool.width - 24, x + (Math.random() - 0.5) * 34)),
          y: Math.max(pool.waterlineY + 18, Math.min(pool.height - 20, y + (Math.random() - 0.5) * 20)),
          bit: Math.random() > 0.5 ? '1' : '0',
          phase: Math.random() * Math.PI * 2,
          ttl: 9
        });
      }
      if (pool.baits.length > 15) {
        pool.baits.splice(0, pool.baits.length - 15);
      }
    }
  }

  function normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle <= -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function drawBinaryShark(s) {
    const ctxP = poolCtx;
    const ampBoost = s.dashTimer > 0 ? 1.35 : 1;
    const turnBend = prefersReducedMotion
      ? 0
      : Math.max(-9, Math.min(9, s.turnRate * s.facing * 2.8));

    // Traveling S-wave spine undulation from head to caudal tail fin
    const headWave = prefersReducedMotion ? 0 : Math.sin(s.phase) * 1.4 * ampBoost;
    const midWave = prefersReducedMotion
      ? 0
      : Math.sin(s.phase - 1.15) * 4.2 * ampBoost + turnBend * 0.45;
    const tailBaseWave = prefersReducedMotion
      ? 0
      : Math.sin(s.phase - 2.25) * 8.2 * ampBoost + turnBend * 0.9;
    const tailTipWave = prefersReducedMotion
      ? 0
      : Math.sin(s.phase - 3.15) * 13.5 * ampBoost + turnBend * 1.35;
    const finBob = prefersReducedMotion ? 0 : Math.cos(s.phase - 0.8) * 2.8;

    const pitch = Math.max(-0.42, Math.min(0.42, Math.sin(s.heading) * 0.55));
    const bankX = Math.abs(s.bankScale) < 0.08 ? (s.bankScale >= 0 ? 0.08 : -0.08) : s.bankScale;

    ctxP.save();
    ctxP.translate(s.x, s.y);
    ctxP.scale(bankX * s.scale, s.scale);
    ctxP.rotate(pitch * (bankX >= 0 ? 1 : -1));

    // Build sleek shark silhouette with S-wave flex
    ctxP.beginPath();
    ctxP.moveTo(58, headWave);
    ctxP.quadraticCurveTo(36, -15 + headWave * 0.6, 10, -16 + midWave * 0.4);
    // Dorsal fin flexes slightly with mid-body wave
    ctxP.lineTo(-4 + midWave * 0.18, -38 + midWave * 0.35);
    ctxP.quadraticCurveTo(-8, -22 + midWave * 0.45, -15, -14 + midWave * 0.6);
    // Taper to caudal peduncle
    ctxP.quadraticCurveTo(-32, -10 + tailBaseWave * 0.7, -46, -5 + tailBaseWave);
    // Caudal tail fin
    ctxP.lineTo(-67, -23 + tailTipWave);
    ctxP.quadraticCurveTo(-57, -3 + tailTipWave * 0.78, -54, 0 + tailTipWave * 0.72);
    ctxP.quadraticCurveTo(-57, 6 + tailTipWave * 0.78, -65, 20 + tailTipWave);
    ctxP.lineTo(-46, 6 + tailBaseWave);
    // Lower body + pelvic fin
    ctxP.quadraticCurveTo(-30, 12 + tailBaseWave * 0.6, -18, 12 + midWave * 0.55);
    ctxP.lineTo(-22, 20 + midWave * 0.65);
    ctxP.lineTo(-10, 13 + midWave * 0.5);
    // Pectoral fin + jaw
    ctxP.quadraticCurveTo(2, 15 + midWave * 0.3, 10, 14 + midWave * 0.25);
    ctxP.lineTo(2, 29 + finBob);
    ctxP.quadraticCurveTo(16, 20 + headWave * 0.4, 24, 13 + headWave * 0.5);
    ctxP.quadraticCurveTo(44, 10 + headWave * 0.8, 58, headWave);
    ctxP.closePath();

    // Clip to shark body and fill with dark crimson + 1010 binary matrix
    ctxP.save();
    ctxP.clip();

    const bodyGrad = ctxP.createLinearGradient(-66, -38, 58, 28);
    bodyGrad.addColorStop(0, 'rgba(42, 4, 8, 0.96)');
    bodyGrad.addColorStop(0.55, 'rgba(110, 10, 16, 0.94)');
    bodyGrad.addColorStop(1, 'rgba(228, 32, 42, 0.88)');
    ctxP.fillStyle = bodyGrad;
    ctxP.fillRect(-74, -46, 144, 88);

    // Draw scrolling 1010 binary lines inside the shark body
    ctxP.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctxP.textAlign = 'left';
    ctxP.textBaseline = 'middle';
    const scrollOffset = prefersReducedMotion ? 0 : (pool.time * 32) % 24;
    const rows = [-22, -11, 0, 11, 22];
    for (let r = 0; r < rows.length; r++) {
      ctxP.fillStyle = r === 2 ? 'rgba(243, 241, 238, 0.9)' : 'rgba(243, 241, 238, 0.44)';
      const yPos = rows[r] + (r - 2) * midWave * 0.08;
      let line = '';
      for (let k = 0; k < 22; k++) {
        line += (k + r) % 2 === 0 ? '1' : '0';
      }
      ctxP.fillText(line, -76 + scrollOffset, yPos);
    }

    ctxP.restore();

    // Gill slits
    ctxP.strokeStyle = 'rgba(243, 241, 238, 0.55)';
    ctxP.lineWidth = 1.2;
    ctxP.beginPath();
    ctxP.moveTo(22, -5 + headWave * 0.5);
    ctxP.lineTo(20, 5 + headWave * 0.5);
    ctxP.moveTo(26, -4 + headWave * 0.5);
    ctxP.lineTo(24, 5 + headWave * 0.5);
    ctxP.moveTo(30, -3 + headWave * 0.5);
    ctxP.lineTo(28, 4 + headWave * 0.5);
    ctxP.stroke();

    // Glowing Spider-Red cyber eye
    ctxP.fillStyle = '#E4202A';
    ctxP.beginPath();
    ctxP.arc(41, -4 + headWave * 0.75, 2.8, 0, Math.PI * 2);
    ctxP.fill();
    ctxP.fillStyle = '#F3F1EE';
    ctxP.beginPath();
    ctxP.arc(41.8, -4.6 + headWave * 0.75, 1, 0, Math.PI * 2);
    ctxP.fill();

    ctxP.restore();
  }

  function updateSharkPool(dt) {
    if (!poolCanvas || !poolCtx || pool.width === 0) return;

    pool.time += dt;
    pool.pointerSpeed = Math.max(0, pool.pointerSpeed - dt * 650);

    // Update pointer heat on 1010 water grid
    for (const cell of pool.bits) {
      if (pool.pointerActive) {
        const d = Math.hypot(cell.x - pool.pointerX, cell.y - pool.pointerY);
        if (d < 84) {
          const boost = 1 - d / 84;
          if (boost > cell.heat) {
            cell.heat = boost;
            if (Math.random() < 0.1) {
              cell.bit = cell.bit === '1' ? '0' : '1';
            }
          }
        }
      }
      cell.heat = Math.max(0, cell.heat - dt * 1.7);
    }

    // Update baits
    for (let i = pool.baits.length - 1; i >= 0; i--) {
      const b = pool.baits[i];
      b.phase += dt * 4;
      b.ttl -= dt;
      if (b.ttl <= 0) {
        pool.baits.splice(i, 1);
      }
    }

    // Update ripples
    for (let i = pool.ripples.length - 1; i >= 0; i--) {
      const r = pool.ripples[i];
      r.radius += dt * 145;
      r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
      if (r.radius >= r.maxRadius) {
        pool.ripples.splice(i, 1);
      }
    }

    // Update particles
    for (let i = pool.particles.length - 1; i >= 0; i--) {
      const p = pool.particles[i];
      p.vy += 180 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        pool.particles.splice(i, 1);
      }
    }

    // Update sharks with smooth angular steering, banking, separation & pointer/bait response
    const minY = pool.waterlineY + 24;
    const maxY = Math.max(minY + 14, pool.height - 24);
    const padX = Math.min(110, pool.width * 0.14);

    for (let idx = 0; idx < pool.sharks.length; idx++) {
      const s = pool.sharks[idx];
      s.dashTimer = Math.max(0, s.dashTimer - dt);

      // Desired target vector
      let targetSpeed = s.baseSpeed;
      let targetAngle = s.heading + Math.sin(pool.time * 0.7 + idx * 2.4) * 0.12;
      let turnResponsiveness = 2.6;

      // 1. Bait chase (highest priority, fast responsive snap)
      if (pool.baits.length > 0) {
        let nearest = pool.baits[0];
        let minDist = Infinity;
        for (const b of pool.baits) {
          const d = Math.hypot(b.x - s.x, b.y - s.y);
          if (d < minDist) {
            minDist = d;
            nearest = b;
          }
        }
        if (minDist < 28 * s.scale) {
          const eatenIdx = pool.baits.indexOf(nearest);
          if (eatenIdx !== -1) pool.baits.splice(eatenIdx, 1);
          spawnBinarySplash(nearest.x, nearest.y, 12, false);
          s.dashTimer = 0.55;
        } else {
          targetAngle = Math.atan2(nearest.y - s.y, nearest.x - s.x);
          targetSpeed = s.baseSpeed * 2.15;
          turnResponsiveness = 6.2;
          s.dashTimer = Math.max(s.dashTimer, 0.18);
        }
      } else if (pool.pointerActive && pool.pointerY > pool.waterlineY - 20) {
        // 2. Responsive cursor tracking: orbit smoothly or dart when water is stirred fast
        const clampedPtrY = Math.max(minY, Math.min(maxY, pool.pointerY));
        const dx = pool.pointerX - s.x;
        const dy = clampedPtrY - s.y;
        const dist = Math.hypot(dx, dy);

        if (pool.pointerSpeed > 260 && dist < 130) {
          // Fast whip scatters/excites the shark cleanly
          targetAngle = Math.atan2(-dy, -dx) + s.orbitDir * 0.4;
          targetSpeed = s.baseSpeed * 1.95;
          turnResponsiveness = 5.8;
          s.dashTimer = Math.max(s.dashTimer, 0.25);
        } else if (dist < 280) {
          const angleToPtr = Math.atan2(dy, dx);
          if (dist > 95) {
            targetAngle = angleToPtr;
            targetSpeed = s.baseSpeed * 1.38;
          } else {
            // Smooth hunting orbit around cursor
            const orbitRadiusDiff = (95 - dist) / 95;
            targetAngle = angleToPtr + s.orbitDir * (Math.PI * 0.5 + orbitRadiusDiff * 0.45);
            targetSpeed = s.baseSpeed * 1.25;
          }
          turnResponsiveness = 4.4;
        }
      }

      // 3. Soft boundary avoidance steering (smooth natural U-turns before walls)
      let avoidX = 0;
      let avoidY = 0;
      if (s.x < padX) avoidX += (padX - s.x) / padX;
      if (s.x > pool.width - padX) avoidX -= (s.x - (pool.width - padX)) / padX;
      if (s.y < minY + 26) avoidY += (minY + 26 - s.y) / 26;
      if (s.y > maxY - 26) avoidY -= (s.y - (maxY - 26)) / 26;

      // 4. Gentle shark-to-shark separation so trio swims naturally
      for (let otherIdx = 0; otherIdx < pool.sharks.length; otherIdx++) {
        if (otherIdx === idx) continue;
        const other = pool.sharks[otherIdx];
        const sx = s.x - other.x;
        const sy = s.y - other.y;
        const sepDist = Math.hypot(sx, sy);
        if (sepDist > 0 && sepDist < 76) {
          const push = (76 - sepDist) / 76;
          avoidX += (sx / sepDist) * push * 0.7;
          avoidY += (sy / sepDist) * push * 0.7;
        }
      }

      if (Math.abs(avoidX) > 0.05 || Math.abs(avoidY) > 0.05) {
        const avoidAngle = Math.atan2(avoidY, avoidX);
        const weight = Math.min(0.92, Math.hypot(avoidX, avoidY));
        const diffAvoid = normalizeAngle(avoidAngle - targetAngle);
        targetAngle = normalizeAngle(targetAngle + diffAvoid * weight);
        turnResponsiveness = Math.max(turnResponsiveness, 4.8);
      }

      // Apply smooth angular velocity & linear speed
      const angleDiff = normalizeAngle(targetAngle - s.heading);
      const maxTurn = turnResponsiveness * dt;
      const stepTurn = Math.max(-maxTurn, Math.min(maxTurn, angleDiff));
      s.turnRate = stepTurn / Math.max(0.001, dt);
      s.heading = normalizeAngle(s.heading + stepTurn);

      s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 4.5);
      s.vx = Math.cos(s.heading) * s.speed;
      s.vy = Math.sin(s.heading) * s.speed;

      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // Smooth 3D-like horizontal bank when changing direction
      if (Math.cos(s.heading) > 0.14) s.facing = 1;
      else if (Math.cos(s.heading) < -0.14) s.facing = -1;
      s.bankScale += (s.facing - s.bankScale) * Math.min(1, dt * 10);

      // Hard safety clamp
      const marginX = 34 * s.scale;
      s.x = Math.max(marginX, Math.min(pool.width - marginX, s.x));
      if (s.y < minY) {
        s.y = minY;
        if (Math.sin(s.heading) < 0) s.heading = normalizeAngle(-s.heading * 0.6);
      } else if (s.y > maxY) {
        s.y = maxY;
        if (Math.sin(s.heading) > 0) s.heading = normalizeAngle(-s.heading * 0.6);
      }

      // Tail kick frequency scales naturally with speed & turning effort
      const speedRatio = s.speed / Math.max(1, s.baseSpeed);
      const turnEffort = Math.min(1.5, Math.abs(s.turnRate) * 0.35);
      s.phase += dt * (5.2 + speedRatio * 3.8 + turnEffort * 2.5);

      // Emit tiny 1010 tail bubble from wagging tail
      if (Math.random() < (s.dashTimer > 0 ? 0.38 : 0.11)) {
        const tailX = s.x - Math.cos(s.heading) * 52 * s.scale;
        const tailY = s.y - Math.sin(s.heading) * 52 * s.scale;
        pool.particles.push({
          x: tailX + (Math.random() - 0.5) * 8,
          y: tailY + (Math.random() - 0.5) * 8,
          vx: -s.vx * 0.18 + (Math.random() - 0.5) * 16,
          vy: -18 - Math.random() * 20,
          bit: Math.random() > 0.5 ? '1' : '0',
          life: 0.85,
          decay: 1.15
        });
      }
    }
  }

  function drawSharkPool() {
    if (!poolCtx || pool.width === 0 || pool.height === 0) return;
    const ctxP = poolCtx;
    const w = pool.width;
    const h = pool.height;
    const wl = pool.waterlineY;

    ctxP.clearRect(0, 0, w, h);

    // Subtle deep crimson underwater ambient glow
    const waterGrad = ctxP.createLinearGradient(0, wl, 0, h);
    waterGrad.addColorStop(0, 'rgba(228, 32, 42, 0.12)');
    waterGrad.addColorStop(0.25, 'rgba(110, 10, 16, 0.22)');
    waterGrad.addColorStop(1, 'rgba(18, 2, 4, 0.65)');
    ctxP.fillStyle = waterGrad;
    ctxP.fillRect(0, wl, w, h - wl);

    // Draw rippling 1010 binary matrix water
    ctxP.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctxP.textAlign = 'center';
    ctxP.textBaseline = 'middle';

    for (const cell of pool.bits) {
      const waveY = prefersReducedMotion ? 0 : Math.sin(pool.time * 2.2 + cell.phase) * 3.2;
      const heat = cell.heat;
      if (heat > 0.15) {
        ctxP.fillStyle = `rgba(228, 32, 42, ${(0.35 + heat * 0.65).toFixed(2)})`;
      } else {
        const baseAlpha = 0.13 + ((cell.x + cell.y) % 3) * 0.04;
        ctxP.fillStyle = `rgba(243, 241, 238, ${baseAlpha.toFixed(2)})`;
      }
      ctxP.fillText(cell.bit, cell.x, cell.y + waveY - heat * 4);
    }

    // Rippling surface wave line
    ctxP.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const y =
        wl +
        (prefersReducedMotion
          ? 0
          : Math.sin(x * 0.018 + pool.time * 2.4) * 4.5 +
            Math.cos(x * 0.032 - pool.time * 1.6) * 2.2);
      if (x === 0) ctxP.moveTo(x, y);
      else ctxP.lineTo(x, y);
    }
    ctxP.strokeStyle = 'rgba(228, 32, 42, 0.78)';
    ctxP.lineWidth = 1.8;
    ctxP.stroke();

    // Expanding click ripples
    for (const r of pool.ripples) {
      ctxP.strokeStyle = `rgba(228, 32, 42, ${r.alpha.toFixed(2)})`;
      ctxP.lineWidth = 1.5;
      ctxP.beginPath();
      ctxP.ellipse(r.x, r.y, r.radius, r.radius * 0.42, 0, 0, Math.PI * 2);
      ctxP.stroke();
    }

    // Active binary baits
    ctxP.font = '700 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    for (const b of pool.baits) {
      const bob = Math.sin(b.phase) * 3;
      ctxP.fillStyle = '#F3F1EE';
      ctxP.fillText(b.bit, b.x, b.y + bob);
    }

    // Draw sharks
    for (const s of pool.sharks) {
      drawBinaryShark(s);
    }

    // Floating 1010 splash & bubble particles
    ctxP.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    for (const p of pool.particles) {
      ctxP.fillStyle = `rgba(228, 32, 42, ${Math.max(0, p.life).toFixed(2)})`;
      ctxP.fillText(p.bit, p.x, p.y);
    }
  }

  if (poolCanvas) {
    poolCanvas.addEventListener(
      'pointermove',
      (event) => {
        if (prefersReducedMotion) return;
        const rect = poolCanvas.getBoundingClientRect();
        const nx = event.clientX - rect.left;
        const ny = event.clientY - rect.top;
        if (pool.pointerActive) {
          const moveDist = Math.hypot(nx - pool.pointerX, ny - pool.pointerY);
          pool.pointerSpeed = Math.min(900, pool.pointerSpeed * 0.5 + moveDist * 18);
          if (moveDist > 18 && Math.random() < 0.4) {
            spawnBinarySplash(nx, ny, 2, false);
          }
        }
        pool.prevPointerX = pool.pointerX;
        pool.prevPointerY = pool.pointerY;
        pool.pointerActive = true;
        pool.pointerX = nx;
        pool.pointerY = ny;
      },
      { passive: true }
    );

    poolCanvas.addEventListener('pointerleave', () => {
      pool.pointerActive = false;
    });

    poolCanvas.addEventListener('pointerdown', (event) => {
      if (prefersReducedMotion) return;
      const rect = poolCanvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pool.pointerActive = true;
      pool.pointerX = x;
      pool.pointerY = y;
      spawnBinarySplash(x, y, 14, true);
    });

    if ('IntersectionObserver' in window) {
      const poolObserver = new IntersectionObserver(
        (entries) => {
          pool.isVisible = entries[0]?.isIntersecting ?? true;
        },
        { rootMargin: '120px' }
      );
      poolObserver.observe(poolCanvas);
    }
  }

  /* --------------------------------------------------------------------------
     Main Animation Loop (Throttled to 1 redraw per animation frame)
     -------------------------------------------------------------------------- */
  function frame(time) {
    const dt = state.lastFrameTime
      ? Math.min(0.05, Math.max(0.001, (time - state.lastFrameTime) / 1000))
      : 0.016;
    state.lastFrameTime = time;

    if (lenis && !prefersReducedMotion) {
      lenis.raf(time);
    }

    updateLenisEffects(dt);
    updateSpiderPhysics(dt);
    updateCrawlers(dt);

    if (!prefersReducedMotion && pool.isVisible) {
      updateSharkPool(dt);
      drawSharkPool();
    }

    if (!prefersReducedMotion) {
      const dx = state.targetMouseX - state.mouseX;
      const dy = state.targetMouseY - state.mouseY;

      if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
        state.mouseX += dx * 0.08;
        state.mouseY += dy * 0.08;
        state.needsDraw = true;
      }
    }

    if (state.needsDraw) {
      drawSpiderWeb();
      state.needsDraw = false;
    }

    requestAnimationFrame(frame);
  }

  /* --------------------------------------------------------------------------
     Resize & Reduced Motion Listeners
     -------------------------------------------------------------------------- */
  window.addEventListener('resize', () => {
    resizeCanvas();
    resizePoolCanvas();
    computeSpiderRestTarget();
    updateScrollIndicators(window.scrollY || 0, 0);
  });

  reducedMotionQuery.addEventListener('change', (event) => {
    prefersReducedMotion = event.matches;
    if (prefersReducedMotion && lenis) {
      lenis.destroy();
      lenis = null;
    } else if (!prefersReducedMotion && !lenis) {
      initLenis();
    }
    state.mouseX = 0;
    state.mouseY = 0;
    state.targetMouseX = 0;
    state.targetMouseY = 0;
    if (prefersReducedMotion) {
      clearCrawlers();
      resetLenisEffects();
      document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-revealed'));
    } else {
      initCrawlers();
    }
    updateScrollIndicators(window.scrollY || 0, 0);
    drawSharkPool();
    state.needsDraw = true;
  });

  /* --------------------------------------------------------------------------
     Boot
     -------------------------------------------------------------------------- */
  resizeCanvas();
  resizePoolCanvas();
  initScrollReveals();
  initLenis();
  computeSpiderRestTarget();
  updateScrollIndicators(window.scrollY || 0, 0);
  updateLenisEffects(0.016);
  renderSpiderAndThread();
  initCrawlers();
  drawSpiderWeb();
  drawSharkPool();
  requestAnimationFrame(frame);
})();
