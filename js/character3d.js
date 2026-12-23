/**
 * Full-Bleed Multi-Angle Gaze Tracking Engine (Mainframe A.R.I.A.-inspired)
 * Uses a 3x3 transparent directional cutout sprite sheet:
 *   Row 0: TOP-LEFT,    UP,     TOP-RIGHT
 *   Row 1: LEFT,        CENTER, RIGHT
 *   Row 2: BOTTOM-LEFT, DOWN,   BOTTOM-RIGHT
 *
 * Smoothly interpolates across all 9 real poses with spring-damped bilinear
 * cross-fading, anchored flush to the bottom edge of the viewport with
 * breathing motion, scroll-linked downward gaze, and reactive studio rim glow.
 */
class CharacterGazeEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sheetSrc = options.sheetSrc || 'assets/character-gaze-sheet.webp';
    this.fallbackSrc = options.fallbackSrc || 'character.jpg';

    this.cols = 3;
    this.rows = 3;
    this.loaded = false;

    // Target & smoothed normalized pointer [-1, 1]
    this.targetX = 0;
    this.targetY = 0;
    this.scrollBiasY = 0;
    this.currX = 0;
    this.currY = 0;

    // Dynamic ambient rim color (RGB)
    this.accentRgb = [6, 182, 212];
    this.targetRgb = [6, 182, 212];

    this.time = 0;
    this.pulse = 0;

    // Offscreen compositing buffer for clean bilinear alpha + rim tinting
    this.offCanvas = document.createElement('canvas');
    this.offCtx = this.offCanvas.getContext('2d');

    this.img = new Image();
    this.img.onload = () => {
      this.tileW = this.img.naturalWidth / this.cols;
      this.tileH = this.img.naturalHeight / this.rows;
      this.loaded = true;
    };
    this.img.onerror = () => {
      // Fallback to single portrait if sprite sheet is missing
      const fb = new Image();
      fb.onload = () => {
        this.img = fb;
        this.cols = 1;
        this.rows = 1;
        this.tileW = fb.naturalWidth;
        this.tileH = fb.naturalHeight;
        this.loaded = true;
      };
      fb.src = this.fallbackSrc;
    };
    this.img.src = this.sheetSrc;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  resize() {
    const parent = this.canvas.parentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = (parent && parent.clientWidth) || window.innerWidth;
    this.h = (parent && parent.clientHeight) || window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setPointer(nx, ny) {
    this.targetX = Math.max(-1, Math.min(1, nx));
    this.targetY = Math.max(-1, Math.min(1, ny));
  }

  setScrollBias(biasY) {
    this.scrollBiasY = Math.max(0, Math.min(0.85, biasY));
  }

  setAccentRgbString(rgbStr) {
    const parts = rgbStr.split(',').map((n) => parseFloat(n.trim()));
    if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
      this.targetRgb = parts;
      this.pulse = 1.0;
    }
  }

  drawTile(ctx, col, row, dx, dy, dw, dh, alpha) {
    if (alpha <= 0.005) return;
    const sx = col * this.tileW;
    const sy = row * this.tileH;
    ctx.globalAlpha = alpha;
    ctx.drawImage(this.img, sx, sy, this.tileW, this.tileH, dx, dy, dw, dh);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    this.time += 0.016;
    this.pulse *= 0.94;

    // Smooth spring-like damping
    const combinedTargetY = Math.max(-1, Math.min(1, this.targetY + this.scrollBiasY));
    this.currX += (this.targetX - this.currX) * 0.11;
    this.currY += (combinedTargetY - this.currY) * 0.11;

    // Smooth color lerp
    for (let i = 0; i < 3; i++) {
      this.accentRgb[i] += (this.targetRgb[i] - this.accentRgb[i]) * 0.08;
    }

    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);

    const r = Math.round(this.accentRgb[0]);
    const g = Math.round(this.accentRgb[1]);
    const b = Math.round(this.accentRgb[2]);

    // 1. Full-screen atmospheric studio backlight (opposing parallax)
    const glowCx = w * 0.5 - this.currX * 55;
    const glowCy = h * 0.54 - this.currY * 35;
    const glowRadius = Math.max(w, h) * 0.52;
    const bgGrad = ctx.createRadialGradient(glowCx, glowCy, 20, glowCx, glowCy, glowRadius);
    bgGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.26 + this.pulse * 0.08})`);
    bgGrad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.07)`);
    bgGrad.addColorStop(1, 'rgba(5, 6, 10, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    if (!this.loaded) return;

    // 2. Compute unconstrained full-height placement anchored flush to the bottom edge
    const aspect = this.tileW / this.tileH;
    const breath = 1 + Math.sin(this.time * 1.4) * 0.008;

    // Occupy ~90% of full viewport height on desktop, clamped cleanly for ultrawide/mobile
    let drawH = h * 0.90 * breath;
    let drawW = drawH * aspect;
    if (drawW > w * 1.18) {
      drawW = w * 1.18;
      drawH = drawW / aspect;
    }

    // Subtle parallax shift while keeping shoulders grounded at bottom edge
    const shiftX = this.currX * 18;
    const shiftY = Math.max(0, this.currY * 8);
    const drawX = (w - drawW) / 2 + shiftX;
    const drawY = h - drawH + shiftY + 6;

    // Prepare offscreen buffer matching character draw size for clean composite + rim light
    const bufW = Math.max(1, Math.round(drawW));
    const bufH = Math.max(1, Math.round(drawH));
    if (this.offCanvas.width !== bufW || this.offCanvas.height !== bufH) {
      this.offCanvas.width = bufW;
      this.offCanvas.height = bufH;
    }

    const octx = this.offCtx;
    octx.clearRect(0, 0, bufW, bufH);
    octx.globalCompositeOperation = 'source-over';

    if (this.cols === 3 && this.rows === 3) {
      // Map [-1, 1] -> [0, 2] across the 3x3 gaze grid
      const gx = (this.currX + 1) * 1.0;
      const gy = (this.currY + 1) * 1.0;

      const x0 = Math.min(1, Math.max(0, Math.floor(gx)));
      const y0 = Math.min(1, Math.max(0, Math.floor(gy)));
      const x1 = x0 + 1;
      const y1 = y0 + 1;

      const fx = Math.max(0, Math.min(1, gx - x0));
      const fy = Math.max(0, Math.min(1, gy - y0));

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const layers = [
        { c: x0, r: y0, w: w00 },
        { c: x1, r: y0, w: w10 },
        { c: x0, r: y1, w: w01 },
        { c: x1, r: y1, w: w11 },
      ].sort((a, b) => b.w - a.w);

      // Strongest pose at 1.0 prevents semi-transparent ghosting against dark bg
      this.drawTile(octx, layers[0].c, layers[0].r, 0, 0, bufW, bufH, 1.0);
      for (let i = 1; i < layers.length; i++) {
        this.drawTile(octx, layers[i].c, layers[i].r, 0, 0, bufW, bufH, Math.min(0.85, layers[i].w * 1.15));
      }
    } else {
      this.drawTile(octx, 0, 0, 0, 0, bufW, bufH, 1.0);
    }

    // 3. Subtle colored studio rim-light glaze masked strictly to the character silhouette
    octx.globalCompositeOperation = 'source-atop';
    octx.globalAlpha = 1;
    const rimGrad = octx.createLinearGradient(
      bufW * (0.85 - this.currX * 0.25),
      bufH * 0.08,
      bufW * 0.25,
      bufH * 0.85
    );
    rimGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.22 + this.pulse * 0.1})`);
    rimGrad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.03)`);
    rimGrad.addColorStop(1, 'rgba(5, 6, 10, 0.28)');
    octx.fillStyle = rimGrad;
    octx.fillRect(0, 0, bufW, bufH);

    // 4. Composite final studio character onto full-bleed hero canvas
    ctx.drawImage(this.offCanvas, drawX, drawY, drawW, drawH);

    // 5. Soft bottom vignette fade so shoulders melt seamlessly into the dark page
    const bottomFade = ctx.createLinearGradient(0, h * 0.78, 0, h);
    bottomFade.addColorStop(0, 'rgba(5, 6, 10, 0)');
    bottomFade.addColorStop(1, 'rgba(5, 6, 10, 0.92)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
  }
}

window.CharacterGazeEngine = CharacterGazeEngine;
