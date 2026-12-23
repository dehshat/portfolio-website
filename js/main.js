document.addEventListener('DOMContentLoaded', () => {
  const { flagship, gridProjects } = window.PORTFOLIO_DATA;
  let activeIndex = 0;
  let activeTab = 'stack';
  let activeSlide = 0;

  if (window.lucide) {
    window.lucide.createIcons();
  }

  const rootStyle = document.documentElement.style;
  const heroParticles = new window.HeroParticleEngine(document.getElementById('hero-particles'));
  const zoomVisualizer = new window.ProjectVisualizer(document.getElementById('zoom-live-canvas'), flagship[0].id);
  const inspectorVisualizer = new window.ProjectVisualizer(document.getElementById('inspector-canvas'), flagship[0].id);

  /* =========================================================
     1. 3D CHARACTER MOUSE + SCROLL PARALLAX ENGINE (GSAP)
     ========================================================= */
  const card3d = document.getElementById('character-card-3d');
  const backglow = document.getElementById('character-backglow');
  const orbitalRing = document.getElementById('character-orbital-ring');
  const charImg = document.getElementById('character-img');
  const lensFlare = document.getElementById('character-lens-flare');
  const cursorTelemetry = document.getElementById('cursor-telemetry');
  const hudTiltReadout = document.getElementById('hud-tilt-readout');

  const qCardRotY = gsap.quickTo(card3d, 'rotationY', { duration: 0.55, ease: 'power3.out' });
  const qCardRotX = gsap.quickTo(card3d, 'rotationX', { duration: 0.55, ease: 'power3.out' });
  const qCardX = gsap.quickTo(card3d, 'x', { duration: 0.65, ease: 'power3.out' });
  const qCardY = gsap.quickTo(card3d, 'y', { duration: 0.65, ease: 'power3.out' });

  const qGlowX = gsap.quickTo(backglow, 'x', { duration: 0.85, ease: 'power2.out' });
  const qGlowY = gsap.quickTo(backglow, 'y', { duration: 0.85, ease: 'power2.out' });
  const qRingX = gsap.quickTo(orbitalRing, 'x', { duration: 0.75, ease: 'power2.out' });
  const qRingY = gsap.quickTo(orbitalRing, 'y', { duration: 0.75, ease: 'power2.out' });

  const qGazeX = gsap.quickTo(charImg, 'x', { duration: 0.45, ease: 'power2.out' });
  const qGazeY = gsap.quickTo(charImg, 'y', { duration: 0.45, ease: 'power2.out' });

  const qFlareX = gsap.quickTo(lensFlare, 'x', { duration: 0.5, ease: 'power2.out' });
  const qFlareY = gsap.quickTo(lensFlare, 'y', { duration: 0.5, ease: 'power2.out' });

  // Subtle idle breathing animation
  gsap.to(charImg, {
    scale: 1.032,
    duration: 3.4,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });

  gsap.to(orbitalRing, {
    rotation: 360,
    duration: 38,
    repeat: -1,
    ease: 'none',
  });

  let normX = 0;
  let normY = 0;
  let scrollBiasY = 0;

  function updateCharacterPose() {
    const combinedY = Math.max(-1, Math.min(1, normY + scrollBiasY));
    const rotY = normX * 14;
    const rotX = -combinedY * 11;

    qCardRotY(rotY);
    qCardRotX(rotX);
    qCardX(normX * 14);
    qCardY(combinedY * 10);

    // Opposing parallax for ambient circular backglow
    qGlowX(-normX * 36);
    qGlowY(-combinedY * 28);
    qRingX(-normX * 18);
    qRingY(-combinedY * 14);

    // Subtle gaze shift inside the portrait frame
    qGazeX(normX * 12);
    qGazeY(combinedY * 9);

    // Specular lens flare glides across the portrait
    qFlareX((normX + 0.6) * 180);
    qFlareY((combinedY + 0.5) * 180);

    heroParticles.setMouse(normX, combinedY);

    if (cursorTelemetry) {
      cursorTelemetry.textContent = `X: ${normX.toFixed(2)} Y: ${combinedY.toFixed(2)}`;
    }
    if (hudTiltReadout) {
      hudTiltReadout.textContent = `${rotY.toFixed(1)}° / ${rotX.toFixed(1)}°`;
    }
  }

  window.addEventListener('pointermove', (e) => {
    normX = (e.clientX / window.innerWidth) * 2 - 1;
    normY = (e.clientY / window.innerHeight) * 2 - 1;
    updateCharacterPose();
  });

  window.addEventListener(
    'scroll',
    () => {
      const maxHeroScroll = window.innerHeight * 0.9;
      scrollBiasY = Math.min(window.scrollY / maxHeroScroll, 1) * 0.55;
      updateCharacterPose();
    },
    { passive: true }
  );

  /* =========================================================
     2. GSAP HERO ENTRANCE & SCROLL-DRIVEN ZOOM TRANSITION
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);

  gsap.from('.hero-stagger > *', {
    y: 26,
    opacity: 0,
    duration: 0.85,
    stagger: 0.08,
    ease: 'power3.out',
  });

  gsap.fromTo(
    '#zoom-stage-frame',
    { scale: 0.86, y: 36, borderRadius: '32px' },
    {
      scale: 1,
      y: 0,
      borderRadius: '20px',
      ease: 'none',
      scrollTrigger: {
        trigger: '#zoom-trigger-wrap',
        start: 'top 85%',
        end: 'top 18%',
        scrub: 0.8,
      },
    }
  );

  /* =========================================================
     3. THEME / ACTIVE PROJECT SYNCHRONIZATION
     ========================================================= */
  function createDockThumbnailSvg(p) {
    if (p.id === 'nexus') {
      return `<svg viewBox="0 0 64 42" class="w-full h-full"><rect width="64" height="42" fill="#050b12"/><circle cx="32" cy="21" r="10" fill="none" stroke="${p.accentBright}" stroke-width="1.5" opacity="0.7"/><circle cx="14" cy="12" r="2.5" fill="${p.accentBright}"/><circle cx="50" cy="14" r="2.5" fill="${p.accentBright}"/><circle cx="48" cy="31" r="2.5" fill="#fff"/><line x1="14" y1="12" x2="32" y2="21" stroke="${p.accent}" stroke-width="1"/><line x1="50" y1="14" x2="32" y2="21" stroke="${p.accent}" stroke-width="1"/><line x1="48" y1="31" x2="32" y2="21" stroke="${p.accent}" stroke-width="1"/></svg>`;
    }
    if (p.id === 'aether') {
      return `<svg viewBox="0 0 64 42" class="w-full h-full"><rect width="64" height="42" fill="#090614"/><ellipse cx="32" cy="21" rx="22" ry="9" fill="none" stroke="${p.accentBright}" stroke-width="1.2" opacity="0.7"/><ellipse cx="32" cy="21" rx="14" ry="15" fill="none" stroke="${p.accent}" stroke-width="1" stroke-dasharray="3 3"/><rect x="29" y="18" width="6" height="6" fill="#fff"/></svg>`;
    }
    if (p.id === 'cyberv') {
      return `<svg viewBox="0 0 64 42" class="w-full h-full"><rect width="64" height="42" fill="#120b04"/><circle cx="32" cy="21" r="14" fill="none" stroke="${p.accent}" stroke-width="1" opacity="0.5"/><rect x="16" y="10" width="16" height="12" fill="none" stroke="${p.accentBright}" stroke-width="1.4"/><rect x="35" y="20" width="14" height="11" fill="none" stroke="#fff" stroke-width="1.2"/></svg>`;
    }
    return `<svg viewBox="0 0 64 42" class="w-full h-full"><rect width="64" height="42" fill="#04110b"/><path d="M6 26 Q 16 10, 26 26 T 46 26 T 58 20" fill="none" stroke="${p.accentBright}" stroke-width="2"/><rect x="10" y="8" width="8" height="4" fill="${p.accent}" opacity="0.8"/><rect x="22" y="8" width="8" height="4" fill="${p.accent}" opacity="0.4"/><rect x="34" y="8" width="8" height="4" fill="${p.accentBright}"/></svg>`;
  }

  function renderBottomDock() {
    const dock = document.getElementById('project-dock');
    dock.innerHTML = flagship
      .map(
        (p, idx) => `
      <button
        class="dock-item ${idx === activeIndex ? 'is-active' : ''} text-left rounded-xl p-2.5 border border-white/8 bg-white/[0.02] flex items-center gap-3 group"
        data-index="${idx}"
        style="--item-accent: ${p.accentBright}; --item-glow: rgba(${p.accentRgb}, 0.55);"
      >
        <div class="w-14 h-10 rounded-lg overflow-hidden border border-white/10 shrink-0">
          ${createDockThumbnailSvg(p)}
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1">
            <span class="font-display font-bold text-sm text-white truncate">${p.name}</span>
            <span class="font-mono-tech text-[10px] text-slate-400">${p.index}</span>
          </div>
          <div class="font-mono-tech text-[10px] text-slate-400 truncate mt-0.5">${p.tagline}</div>
        </div>
      </button>
    `
      )
      .join('');

    dock.querySelectorAll('.dock-item').forEach((btn) => {
      const idx = Number(btn.dataset.index);
      btn.addEventListener('mouseenter', () => setActiveProject(idx));
      btn.addEventListener('click', () => {
        setActiveProject(idx);
        document.getElementById('zoom-showcase').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function renderZoomQuickSwitcher() {
    const container = document.getElementById('zoom-quick-switcher');
    container.innerHTML = flagship
      .map(
        (p, idx) => `
      <button
        class="px-3 py-1.5 rounded-xl text-xs font-mono-tech border transition-all ${
          idx === activeIndex
            ? 'bg-accent text-slate-950 border-transparent font-semibold'
            : 'bg-black/60 text-slate-300 border-white/15 hover:border-white/35'
        }"
        data-zoom-idx="${idx}"
      >
        ${p.name}
      </button>
    `
      )
      .join('');

    container.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => setActiveProject(Number(btn.dataset.zoomIdx)));
    });
  }

  function renderInspectorTabContent(project) {
    const panel = document.getElementById('inspector-tab-content');

    if (activeTab === 'stack') {
      panel.innerHTML = `
        <div class="space-y-2.5">
          ${project.stack
            .map(
              (item) => `
            <div class="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/8">
              <span class="font-semibold text-white">${item.name}</span>
              <span class="font-mono-tech text-xs text-slate-400">${item.role}</span>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    } else if (activeTab === 'architecture') {
      panel.innerHTML = `
        <div class="space-y-3">
          ${project.architecture
            .map(
              (a) => `
            <div class="p-3 rounded-xl bg-white/[0.03] border border-white/8">
              <div class="font-mono-tech text-xs text-accent font-semibold">${a.step}</div>
              <p class="text-xs text-slate-300 mt-1 leading-relaxed">${a.detail}</p>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    } else if (activeTab === 'demo') {
      panel.innerHTML = `
        <div class="flex flex-col justify-between h-full gap-4">
          <div>
            <div class="font-mono-tech text-[11px] uppercase tracking-widest text-accent">Interactive Sandbox Control</div>
            <p class="text-slate-300 text-sm mt-2 leading-relaxed">${project.demoControls.prompt}</p>
            <div id="demo-live-status" class="mt-3 p-3 rounded-xl bg-black/50 border border-white/10 font-mono-tech text-xs text-slate-200">
              ${project.demoControls.statusText}
            </div>
          </div>
          <button id="demo-pulse-trigger" class="w-full py-2.5 px-4 rounded-xl bg-accent text-slate-950 font-semibold text-xs hover:brightness-110 transition-all">
            ${project.demoControls.actionLabel}
          </button>
        </div>
      `;
      document.getElementById('demo-pulse-trigger').addEventListener('click', () => {
        inspectorVisualizer.triggerPulse();
        zoomVisualizer.triggerPulse();
        const statusEl = document.getElementById('demo-live-status');
        statusEl.textContent = `[${new Date().toLocaleTimeString()}] Signal injected into ${project.shortCode} runtime — nominal response.`;
      });
    } else {
      panel.innerHTML = `
        <div class="relative">
          <pre class="font-mono-tech text-[11px] leading-relaxed text-slate-200 overflow-x-auto p-3 rounded-xl bg-[#03050a] border border-white/10"><code>${project.codeSnippet.replace(/</g, '&lt;')}</code></pre>
        </div>
      `;
    }
  }

  function updateInspector(project) {
    document.getElementById('inspector-counter').textContent = `${project.index} / 0${flagship.length}`;
    document.getElementById('inspector-category').textContent = project.category;
    document.getElementById('inspector-tagline').textContent = project.tagline;
    document.getElementById('inspector-title').textContent = project.name;
    document.getElementById('inspector-summary').textContent = project.summary;
    document.getElementById('inspector-code-link').href = project.repoUrl;
    document.getElementById('carousel-slide-label').textContent = project.slides[activeSlide];

    document.getElementById('inspector-metrics').innerHTML = project.metrics
      .map(
        (m) => `
      <div class="px-3 py-1.5 rounded-lg bg-white/5 border border-white/8">
        <span class="font-mono-tech text-[10px] text-slate-400 uppercase mr-1.5">${m.label}</span>
        <span class="font-mono-tech text-xs text-white font-semibold">${m.value}</span>
      </div>
    `
      )
      .join('');

    const dots = document.getElementById('carousel-dots');
    dots.innerHTML = project.slides
      .map(
        (_, sIdx) => `
      <button
        aria-label="Slide ${sIdx + 1}"
        class="h-1.5 rounded-full transition-all ${sIdx === activeSlide ? 'w-6 bg-accent' : 'w-2 bg-white/25 hover:bg-white/45'}"
        data-slide="${sIdx}"
      ></button>
    `
      )
      .join('');

    dots.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSlide = Number(btn.dataset.slide);
        inspectorVisualizer.setProject(project.id, activeSlide);
        updateInspector(project);
      });
    });

    renderInspectorTabContent(project);
  }

  function setActiveProject(idx) {
    activeIndex = idx;
    activeSlide = 0;
    const project = flagship[idx];

    // Update CSS custom properties for ambient backlighting & UI accents
    rootStyle.setProperty('--accent', project.accent);
    rootStyle.setProperty('--accent-bright', project.accentBright);
    rootStyle.setProperty('--accent-rgb', project.accentRgb);

    // Update Hero texts & HUD
    document.getElementById('nav-active-mood').textContent = project.moodLabel;
    document.getElementById('hero-active-tag').textContent = `Featured Build // ${project.index}`;
    document.getElementById('hero-project-summary').innerHTML = `Currently spotlighting <strong class="text-white">${project.name}</strong> — ${project.summary}`;
    document.getElementById('hero-stat-focus').textContent = project.focusStat;
    document.getElementById('character-mood-badge').textContent = project.shortCode;
    document.getElementById('hud-theme-name').textContent = project.themeName;

    // Update Zoom stage texts
    document.getElementById('zoom-window-title').textContent = project.windowTitle;
    document.getElementById('zoom-badge').textContent = `${project.category} // ${project.themeName}`;
    document.getElementById('zoom-version').textContent = project.version;
    document.getElementById('zoom-title').textContent = project.name;
    document.getElementById('zoom-desc').textContent = project.summary;

    // Update Visualizers & Particles
    heroParticles.setAccentRgb(project.accentRgb);
    zoomVisualizer.setProject(project.id, 0);
    inspectorVisualizer.setProject(project.id, 0);

    // Sync Dock active state
    document.querySelectorAll('.dock-item').forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
    });

    renderZoomQuickSwitcher();
    updateInspector(project);
  }

  /* =========================================================
     4. INSPECTOR TABS & CAROUSEL EVENTS
     ========================================================= */
  document.querySelectorAll('.inspector-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      activeTab = tabBtn.dataset.tab;
      document.querySelectorAll('.inspector-tab').forEach((b) => b.classList.remove('is-active'));
      tabBtn.classList.add('is-active');
      renderInspectorTabContent(flagship[activeIndex]);
    });
  });

  document.getElementById('carousel-prev').addEventListener('click', () => {
    const nextIdx = (activeIndex - 1 + flagship.length) % flagship.length;
    setActiveProject(nextIdx);
  });

  document.getElementById('carousel-next').addEventListener('click', () => {
    const nextIdx = (activeIndex + 1) % flagship.length;
    setActiveProject(nextIdx);
  });

  document.getElementById('zoom-inspect-btn').addEventListener('click', () => {
    document.getElementById('work').scrollIntoView({ behavior: 'smooth' });
  });

  /* =========================================================
     5. FILTERABLE GLASSMORPHIC PROJECT GRID
     ========================================================= */
  function renderProjectGrid(filter = 'All') {
    const grid = document.getElementById('project-grid');
    const items = filter === 'All' ? gridProjects : gridProjects.filter((p) => p.category === filter);

    grid.innerHTML = items
      .map(
        (p) => `
      <article class="glass-card rounded-2xl p-6 flex flex-col justify-between group cursor-pointer" data-flagship="${p.flagshipIndex}">
        <div>
          <div class="flex items-center justify-between gap-2 mb-4">
            <span class="font-mono-tech text-[11px] uppercase tracking-widest px-2.5 py-1 rounded-full border"
                  style="color: ${p.accent}; border-color: ${p.accent}55; background: ${p.accent}18;">
              ${p.category}
            </span>
            <span class="w-2.5 h-2.5 rounded-full" style="background: ${p.accent}; box-shadow: 0 0 12px ${p.accent};"></span>
          </div>

          <h3 class="font-display font-bold text-xl text-white group-hover:text-accent transition-colors">${p.name}</h3>
          <div class="font-mono-tech text-xs text-slate-400 mt-1">${p.tagline}</div>
          <p class="text-sm text-slate-300 mt-3 leading-relaxed">${p.description}</p>
        </div>

        <div class="mt-6 pt-4 border-t border-white/8 flex items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${p.stack
              .map(
                (tech) =>
                  `<span class="font-mono-tech text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-slate-300 border border-white/8">${tech}</span>`
              )
              .join('')}
          </div>
          <span class="font-mono-tech text-xs text-slate-400 group-hover:text-white transition-colors shrink-0">Inspect →</span>
        </div>
      </article>
    `
      )
      .join('');

    gsap.from('#project-grid article', {
      y: 20,
      opacity: 0,
      duration: 0.45,
      stagger: 0.06,
      ease: 'power2.out',
      clearProps: 'transform',
    });

    grid.querySelectorAll('article').forEach((card) => {
      card.addEventListener('click', () => {
        const targetIdx = Number(card.dataset.flagship);
        setActiveProject(targetIdx);
        document.getElementById('work').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderProjectGrid(btn.dataset.filter);
    });
  });

  /* =========================================================
     6. MOBILE MENU & CONTACT INTERACTIONS
     ========================================================= */
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');

  mobileBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
  });

  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
  });

  const copyBtn = document.getElementById('copy-email-btn');
  const copyLabel = document.getElementById('copy-email-label');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('hello@dehshat.dev');
      copyLabel.textContent = 'Copied: hello@dehshat.dev';
      setTimeout(() => {
        copyLabel.textContent = 'Copy Contact Email';
      }, 2400);
    } catch {
      copyLabel.textContent = 'hello@dehshat.dev';
    }
  });

  // Initial render
  renderBottomDock();
  setActiveProject(0);
  renderProjectGrid('All');
});
