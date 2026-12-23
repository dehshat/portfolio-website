document.addEventListener('DOMContentLoaded', () => {
  const { flagship, gridProjects } = window.PORTFOLIO_DATA;
  let activeIndex = 0;
  let activeTab = 'stack';
  let activeSlide = 0;

  if (window.lucide) {
    window.lucide.createIcons();
  }

  const rootStyle = document.documentElement.style;
  const gazeEngine = new window.CharacterGazeEngine(document.getElementById('character-gaze-canvas'), {
    headSrc: 'assets/character-head.png?v=3',
    torsoSrc: 'assets/character-torso.png?v=3',
    depthSrc: 'assets/character-head-depth.png?v=3',
    specSrc: 'assets/character-head-spec.png?v=3',
    fallbackSrc: 'character.jpg?v=3',
  });
  const heroParticles = new window.HeroParticleEngine(document.getElementById('hero-particles'));
  const zoomVisualizer = new window.ProjectVisualizer(document.getElementById('zoom-live-canvas'), flagship[0].id);
  const inspectorVisualizer = new window.ProjectVisualizer(document.getElementById('inspector-canvas'), flagship[0].id);

  /* =========================================================
     1. FULL-SCREEN GAZE & SCROLL TRACKING
     ========================================================= */
  let normX = 0;
  let normY = 0;
  let scrollBiasY = 0;

  function syncGaze() {
    const combinedY = Math.max(-1, Math.min(1, normY + scrollBiasY));
    gazeEngine.setPointer(normX, normY);
    gazeEngine.setScrollBias(scrollBiasY);
    heroParticles.setMouse(normX, combinedY);
  }

  window.addEventListener('pointermove', (e) => {
    normX = (e.clientX / window.innerWidth) * 2 - 1;
    normY = (e.clientY / window.innerHeight) * 2 - 1;
    syncGaze();
  });

  window.addEventListener(
    'scroll',
    () => {
      const maxHeroScroll = window.innerHeight * 0.85;
      scrollBiasY = Math.min(window.scrollY / maxHeroScroll, 1) * 0.8;
      syncGaze();
    },
    { passive: true }
  );

  /* =========================================================
     2. GSAP HERO ENTRANCE & SCROLL-DRIVEN ZOOM TRANSITION
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);

  gsap.from('.hero-stagger > *', {
    y: 22,
    opacity: 0,
    duration: 0.85,
    stagger: 0.1,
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
     3. MINIMALIST BOTTOM PROJECT DOCK & MOOD SYNC
     ========================================================= */
  function renderBottomDock() {
    const dock = document.getElementById('project-dock');
    dock.innerHTML = flagship
      .map(
        (p, idx) => `
      <button
        class="dock-item ${idx === activeIndex ? 'is-active' : ''} rounded-full px-4 py-2 border border-white/10 bg-black/50 backdrop-blur-md flex items-center gap-2.5 text-xs font-mono-tech text-slate-300 hover:text-white"
        data-index="${idx}"
        style="--item-accent: ${p.accentBright}; --item-glow: rgba(${p.accentRgb}, 0.55);"
      >
        <span class="w-2 h-2 rounded-full shrink-0" style="background: ${p.accentBright}; box-shadow: 0 0 10px ${p.accentBright};"></span>
        <span class="font-medium tracking-wide">${p.name}</span>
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

    const moodEl = document.getElementById('nav-active-mood');
    if (moodEl) moodEl.textContent = project.moodLabel;

    // Update Zoom stage texts
    document.getElementById('zoom-window-title').textContent = project.windowTitle;
    document.getElementById('zoom-badge').textContent = `${project.category} // ${project.themeName}`;
    document.getElementById('zoom-version').textContent = project.version;
    document.getElementById('zoom-title').textContent = project.name;
    document.getElementById('zoom-desc').textContent = project.summary;

    // Update Full-Screen Character Rim Lighting, Visualizers & Particles
    gazeEngine.setAccentRgbString(project.accentRgb);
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
