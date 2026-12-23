/* =========================================================
   LIVE CANVAS VISUALIZERS & HERO DIGITAL PARTICLE ENGINE
   ========================================================= */

class HeroParticleEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.accentRgb = '6, 182, 212';
    this.mouseX = 0;
    this.mouseY = 0;
    this.count = 34;

    this.resize();
    this.initParticles();
    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  setAccentRgb(rgb) {
    this.accentRgb = rgb;
  }

  setMouse(nx, ny) {
    this.mouseX = nx;
    this.mouseY = ny;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = rect.width || 480;
    this.h = rect.height || 520;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  initParticles() {
    this.particles = [];
    for (let i = 0; i < this.count; i++) {
      this.particles.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -0.2 - Math.random() * 0.45,
        r: 1.2 + Math.random() * 2.2,
        alpha: 0.25 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  animate() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);

    for (const p of this.particles) {
      p.phase += 0.03;
      p.x += p.vx + this.mouseX * 0.35;
      p.y += p.vy + this.mouseY * 0.25;

      if (p.y < -10) p.y = h + 10;
      if (p.y > h + 10) p.y = -10;
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;

      const pulse = 0.65 + 0.35 * Math.sin(p.phase);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${this.accentRgb}, ${p.alpha * pulse})`;
      ctx.shadowColor = `rgba(${this.accentRgb}, 0.85)`;
      ctx.shadowBlur = 10;
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    requestAnimationFrame(() => this.animate());
  }
}

class ProjectVisualizer {
  constructor(canvas, initialProjectId = 'nexus') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.projectId = initialProjectId;
    this.slideIndex = 0;
    this.time = 0;
    this.pulseBoost = 0;
    this.nodes = [];

    this.resize();
    this.seedNodes();
    window.addEventListener('resize', () => this.resize());
    this.loop();
  }

  setProject(projectId, slideIndex = 0) {
    this.projectId = projectId;
    this.slideIndex = slideIndex;
    this.pulseBoost = 1.0;
  }

  triggerPulse() {
    this.pulseBoost = 1.6;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = rect.width || 640;
    this.h = rect.height || 400;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  seedNodes() {
    this.nodes = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2,
      radius: 0.22 + (i % 3) * 0.13,
      speed: 0.004 + (i % 4) * 0.002,
      size: 3 + (i % 3) * 2,
    }));
  }

  drawGrid(rgb, step = 42) {
    const { ctx, w, h } = this;
    ctx.strokeStyle = `rgba(${rgb}, 0.07)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  renderNexus() {
    const { ctx, w, h, time } = this;
    const rgb = '6, 182, 212';
    this.drawGrid(rgb, 44);

    const cx = w * 0.52;
    const cy = h * 0.46;
    const minDim = Math.min(w, h);

    // Central glow
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, minDim * 0.45);
    grad.addColorStop(0, `rgba(34, 211, 238, ${0.26 + this.pulseBoost * 0.12})`);
    grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Compute neural graph nodes
    const pts = this.nodes.map((n, i) => {
      const a = n.angle + time * n.speed * (1 + this.pulseBoost * 0.8) + this.slideIndex * 0.5;
      const rx = minDim * n.radius * (1.2 + 0.1 * Math.sin(time * 0.02 + i));
      const ry = minDim * n.radius * 0.72;
      return {
        x: cx + Math.cos(a) * rx,
        y: cy + Math.sin(a) * ry,
        size: n.size,
      };
    });

    // Connections
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[i].x - pts[j].x;
        const dy = pts[i].y - pts[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < minDim * 0.34) {
          ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - dist / (minDim * 0.34)) * 0.38})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }

    // Traveling reasoning pulse packets
    pts.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + (idx % 3 === 0 ? Math.sin(time * 0.08) * 1.2 : 0), 0, Math.PI * 2);
      ctx.fillStyle = idx % 4 === 0 ? '#ffffff' : '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 14;
      ctx.fill();
    });
    ctx.shadowBlur = 0;

    // Core agent ring
    ctx.beginPath();
    ctx.arc(cx, cy, 24 + Math.sin(time * 0.06) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  renderAether() {
    const { ctx, w, h, time } = this;
    const rgb = '139, 92, 246';
    this.drawGrid(rgb, 48);

    const cx = w * 0.5;
    const cy = h * 0.47;
    const minDim = Math.min(w, h);

    // Violet ambient core
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, minDim * 0.48);
    grad.addColorStop(0, `rgba(168, 85, 247, ${0.28 + this.pulseBoost * 0.14})`);
    grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 3D-projected orbital rings
    for (let r = 1; r <= 3; r++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.004 * (r % 2 === 0 ? -1 : 1) + r * 0.6 + this.slideIndex * 0.4);
      ctx.scale(1, 0.48 + r * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, minDim * (0.14 + r * 0.1), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.32 - r * 0.05})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Orbiting shard nodes + packet beams
    const shardCount = 12;
    const shards = [];
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2 + time * 0.012 * (1 + this.pulseBoost * 0.6);
      const rad = minDim * (0.24 + (i % 2) * 0.14);
      const sx = cx + Math.cos(a) * rad;
      const sy = cy + Math.sin(a) * rad * 0.62;
      shards.push({ x: sx, y: sy });

      ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      ctx.fillStyle = i % 3 === 0 ? '#f5d0fe' : '#a855f7';
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 14;
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
    }
    ctx.shadowBlur = 0;

    // Animated packet traveling between shards
    const activeIdx = Math.floor(time * 0.05) % shardCount;
    const nextIdx = (activeIdx + 5) % shardCount;
    const frac = (time * 0.05) % 1;
    const px = shards[activeIdx].x + (shards[nextIdx].x - shards[activeIdx].x) * frac;
    const py = shards[activeIdx].y + (shards[nextIdx].y - shards[activeIdx].y) * frac;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  renderCyberV() {
    const { ctx, w, h, time } = this;
    const rgb = '245, 158, 11';
    this.drawGrid(rgb, 36);

    const cx = w * 0.5;
    const cy = h * 0.48;
    const maxR = Math.min(w, h) * 0.38;

    // Radar concentric rings
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (maxR / 4) * i, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Rotating radar sweep wedge
    const sweepAngle = time * 0.03 * (1 + this.pulseBoost * 0.7) + this.slideIndex;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sweepAngle);
    const sweepGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, maxR);
    sweepGrad.addColorStop(0, 'rgba(251, 146, 60, 0.42)');
    sweepGrad.addColorStop(1, 'rgba(245, 158, 11, 0.02)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, 0, Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Moving CV bounding boxes with confidence tags
    const targets = [
      { id: 'OBJ-01', conf: '98.7%', ox: -0.22, oy: -0.14, bw: 92, bh: 64 },
      { id: 'OBJ-02', conf: '95.1%', ox: 0.18, oy: -0.06, bw: 108, bh: 72 },
      { id: 'OBJ-03', conf: '92.4%', ox: -0.04, oy: 0.16, bw: 86, bh: 58 },
    ];

    targets.forEach((t, idx) => {
      const tx = cx + t.ox * w + Math.sin(time * 0.025 + idx * 2) * 26 - t.bw / 2;
      const ty = cy + t.oy * h + Math.cos(time * 0.02 + idx) * 18 - t.bh / 2;

      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(tx, ty, t.bw, t.bh);

      // Corner brackets
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.fillRect(tx, ty - 18, t.bw, 18);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(`${t.id} ${t.conf}`, tx + 5, ty - 6);
    });
  }

  renderSynthOS() {
    const { ctx, w, h, time } = this;
    const rgb = '16, 185, 129';
    this.drawGrid(rgb, 40);

    // Modular memory blocks grid
    const cols = 10;
    const rows = 4;
    const padX = w * 0.1;
    const padY = h * 0.16;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h * 0.34) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wave = Math.sin(time * 0.05 + c * 0.6 + r * 0.9 + this.slideIndex);
        const active = wave > 0.25 - this.pulseBoost * 0.35;
        ctx.fillStyle = active ? 'rgba(52, 211, 153, 0.34)' : 'rgba(16, 185, 129, 0.07)';
        ctx.strokeStyle = active ? 'rgba(52, 211, 153, 0.7)' : 'rgba(16, 185, 129, 0.18)';
        ctx.lineWidth = 1;
        const bx = padX + c * cellW + 4;
        const by = padY + r * cellH + 4;
        ctx.fillRect(bx, by, cellW - 8, cellH - 8);
        ctx.strokeRect(bx, by, cellW - 8, cellH - 8);
      }
    }

    // Real-time kernel oscilloscope waveform
    const baseY = h * 0.72;
    ctx.beginPath();
    for (let x = padX; x <= w - padX; x += 4) {
      const norm = (x - padX) / (w - padX * 2);
      const env = Math.sin(norm * Math.PI);
      const y =
        baseY +
        Math.sin(norm * 18 + time * 0.1) * (24 + this.pulseBoost * 16) * env +
        Math.cos(norm * 36 - time * 0.07) * 10 * env;
      if (x === padX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  loop() {
    this.time += 1;
    this.pulseBoost *= 0.94;

    const { ctx, w, h } = this;
    ctx.fillStyle = '#04060b';
    ctx.fillRect(0, 0, w, h);

    if (this.projectId === 'nexus') this.renderNexus();
    else if (this.projectId === 'aether') this.renderAether();
    else if (this.projectId === 'cyberv') this.renderCyberV();
    else this.renderSynthOS();

    requestAnimationFrame(() => this.loop());
  }
}

window.HeroParticleEngine = HeroParticleEngine;
window.ProjectVisualizer = ProjectVisualizer;
