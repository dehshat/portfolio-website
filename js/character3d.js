/**
 * Three.js 3D Articulated Neck & Head Cursor-Tracking Engine
 * ---------------------------------------------------------
 * Renders the person as a real 3D WebGL character rig:
 *   - Stationary 3D torso/shoulders anchored rock-solid at the bottom edge
 *     (subtle chest breathing only — never slides or rotates with the cursor).
 *   - Hierarchical 3D neckPivot -> headPivot rig mounted at the anatomical
 *     neck joint with spring-damped yaw, pitch, and natural roll toward the cursor.
 *   - High-resolution 96x96 3D depth-displaced head mesh with real-time
 *     Sobel-derived 3D normals, reactive project-accent Fresnel rim lighting,
 *     and moving 3D specular reflections gliding across the sunglasses lenses.
 *   - Automatic 2D canvas fallback if WebGL is unavailable.
 */
class CharacterGazeEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.headSrc = options.headSrc || 'assets/character-head.png?v=3';
    this.torsoSrc = options.torsoSrc || 'assets/character-torso.png?v=3';
    this.depthSrc = options.depthSrc || 'assets/character-head-depth.png?v=3';
    this.specSrc = options.specSrc || 'assets/character-head-spec.png?v=3';
    this.fallbackSrc = options.fallbackSrc || 'character.jpg?v=3';

    // Target & spring-damped normalized pointer [-1, 1]
    this.targetX = 0;
    this.targetY = 0;
    this.scrollBiasY = 0;

    // Spring physics state for organic head/neck weight
    this.currX = 0;
    this.currY = 0;
    this.velX = 0;
    this.velY = 0;

    // Dynamic ambient rim color (RGB 0..255)
    this.accentRgb = [6, 182, 212];
    this.targetRgb = [6, 182, 212];

    this.time = 0;
    this.pulse = 0;
    this.useWebGL = false;

    if (window.THREE && this.initWebGL()) {
      this.useWebGL = true;
    } else {
      this.initFallback2D();
    }

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.animate();
  }

  /* =========================================================
     THREE.JS 3D ARTICULATED RIG
     ========================================================= */
  initWebGL() {
    try {
      const THREE = window.THREE;
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setClearColor(0x000000, 0);

      this.scene = new THREE.Scene();
      // 28deg FOV (~85mm studio portrait lens) for natural 3D perspective without distortion
      this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
      this.camera.position.set(0, 0.02, 4.65);

      // Root character container anchored flush to bottom of viewport
      this.characterRoot = new THREE.Group();
      this.scene.add(this.characterRoot);

      // Image aspect ratio: 640 x 480 = 4:3
      const planeH = 2.15;
      const planeW = planeH * (640 / 480);
      this.planeW = planeW;
      this.planeH = planeH;

      // 1. Atmospheric studio backlight halo behind the character
      this.glowUniforms = {
        uColor: { value: new THREE.Vector3(6 / 255, 182 / 255, 212 / 255) },
        uPulse: { value: 0.0 },
        uOffset: { value: new THREE.Vector2(0, 0) },
      };
      const glowMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.glowUniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uPulse;
          uniform vec2 uOffset;
          varying vec2 vUv;
          void main() {
            vec2 center = vec2(0.5, 0.48) + uOffset;
            float d = length((vUv - center) * vec2(1.15, 1.0));
            float core = smoothstep(0.62, 0.0, d);
            float halo = pow(core, 1.9) * (0.28 + uPulse * 0.10);
            gl_FragColor = vec4(uColor, halo);
          }
        `,
      });
      this.glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.6), glowMat);
      this.glowMesh.position.set(0, 0.05, -0.9);
      this.scene.add(this.glowMesh);

      // Load textures
      const loader = new THREE.TextureLoader();
      const loadTex = (url) => {
        const tex = loader.load(url);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        return tex;
      };

      const torsoTex = loadTex(this.torsoSrc);
      const headTex = loadTex(this.headSrc);
      const depthTex = loadTex(this.depthSrc);
      const specTex = loadTex(this.specSrc);

      // 2. STATIONARY 3D TORSO / SHOULDERS GROUP (never moves with cursor!)
      this.torsoGroup = new THREE.Group();
      this.characterRoot.add(this.torsoGroup);

      this.torsoUniforms = {
        uMap: { value: torsoTex },
        uAccent: { value: new THREE.Vector3(6 / 255, 182 / 255, 212 / 255) },
        uPulse: { value: 0.0 },
      };

      const torsoGeo = new THREE.PlaneGeometry(planeW, planeH, 32, 32);
      const torsoMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: this.torsoUniforms,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          void main() {
            vUv = uv;
            vec3 pos = position;
            // Subtle cylindrical 3D curvature across the shoulders/chest
            float nx = (uv.x - 0.5) * 2.0;
            pos.z -= (nx * nx) * 0.22;
            vec3 localN = normalize(vec3(nx * 0.45, 0.08, 1.0));
            vNormalView = normalize(normalMatrix * localN);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform vec3 uAccent;
          uniform float uPulse;
          varying vec2 vUv;
          varying vec3 vNormalView;
          void main() {
            vec4 tex = texture2D(uMap, vUv);
            if (tex.a < 0.015) discard;

            // Subtle 3D shoulder rim lighting reacting to active project color
            vec3 N = normalize(vNormalView);
            vec3 V = vec3(0.0, 0.0, 1.0);
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
            vec3 rimDir = normalize(vec3(0.65, 0.55, 0.35));
            float rimWrap = smoothstep(-0.1, 0.9, dot(N, rimDir));
            vec3 col = tex.rgb + uAccent * fresnel * (0.28 + uPulse * 0.14) * (0.45 + 0.55 * rimWrap);

            // Soft bottom vignette fade so shoulders melt seamlessly into obsidian background
            float bottomFade = smoothstep(0.0, 0.20, vUv.y);
            col = mix(vec3(0.0196, 0.0235, 0.0392), col, 0.25 + 0.75 * bottomFade);
            float alpha = tex.a * smoothstep(0.0, 0.06, vUv.y);

            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      this.torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
      // Sit slightly behind the articulating neck/head depth plane
      this.torsoMesh.position.set(0, 0, -0.04);
      this.torsoGroup.add(this.torsoMesh);

      // 3. ARTICULATED 3D NECK PIVOT -> HEAD PIVOT HIERARCHY
      // In 640x480 image coords:
      //   Collar / base of neck is around y = 398 => v = 1 - 398/480 = 0.171 => localY = (0.171 - 0.5) * planeH = -0.707
      //   Upper neck / skull joint is around y = 338 => v = 1 - 338/480 = 0.296 => localY = (0.296 - 0.5) * planeH = -0.439
      const neckJointY = -0.70;
      const headJointOffsetY = 0.27;

      this.neckPivot = new THREE.Group();
      this.neckPivot.position.set(0, neckJointY, -0.02);
      this.characterRoot.add(this.neckPivot);

      this.headPivot = new THREE.Group();
      this.headPivot.position.set(0, headJointOffsetY, 0.03);
      this.neckPivot.add(this.headPivot);

      this.headUniforms = {
        uMap: { value: headTex },
        uDepthMap: { value: depthTex },
        uSpecMap: { value: specTex },
        uDepthScale: { value: 0.34 },
        uAccent: { value: new THREE.Vector3(6 / 255, 182 / 255, 212 / 255) },
        uPulse: { value: 0.0 },
        uLightDir: { value: new THREE.Vector3(0.55, 0.45, 0.75).normalize() },
      };

      const headGeo = new THREE.PlaneGeometry(planeW, planeH, 96, 96);
      const headMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: this.headUniforms,
        vertexShader: `
          uniform sampler2D uDepthMap;
          uniform float uDepthScale;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewPos;

          void main() {
            vUv = uv;
            float d = texture2D(uDepthMap, uv).r;

            // Compute smooth 3D surface normal from depth map neighbors
            vec2 texel = vec2(1.0 / 320.0, 1.0 / 240.0);
            float dL = texture2D(uDepthMap, uv - vec2(texel.x, 0.0)).r;
            float dR = texture2D(uDepthMap, uv + vec2(texel.x, 0.0)).r;
            float dD = texture2D(uDepthMap, uv - vec2(0.0, texel.y)).r;
            float dU = texture2D(uDepthMap, uv + vec2(0.0, texel.y)).r;

            vec3 pos = position;
            // Displace forward along anatomical 3D head relief + subtle spherical wrap at outer edges
            float dx = (uv.x - 0.5) * 2.0;
            float dy = (uv.y - 0.54) * 2.0;
            float wrapBack = (dx * dx * 0.16 + dy * dy * 0.08);
            pos.z += d * uDepthScale - wrapBack;

            vec3 localNormal = normalize(vec3(
              (dL - dR) * 2.4 + dx * 0.32,
              (dD - dU) * 2.4 + dy * 0.18,
              1.0
            ));

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            vViewPos = -mvPos.xyz;
            vNormalView = normalize(normalMatrix * localNormal);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform sampler2D uSpecMap;
          uniform vec3 uAccent;
          uniform float uPulse;
          uniform vec3 uLightDir;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewPos;

          void main() {
            vec4 tex = texture2D(uMap, vUv);
            if (tex.a < 0.015) discard;

            vec3 N = normalize(vNormalView);
            vec3 V = normalize(vViewPos);
            vec3 L = normalize(uLightDir);

            // Subtle studio key-light shading that shifts naturally as the 3D head turns
            float ndotl = max(dot(N, L), 0.0);
            float keyShade = 0.88 + 0.18 * ndotl;
            vec3 col = tex.rgb * keyShade;

            // Dynamic 3D Fresnel studio rim-light glaze masked to head contours
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);
            vec3 rimL = normalize(vec3(0.75, 0.45, 0.25));
            float rimBias = smoothstep(-0.2, 0.9, dot(N, rimL));
            col += uAccent * fresnel * (0.34 + uPulse * 0.16) * (0.4 + 0.6 * rimBias);

            // Dynamic 3D specular reflection gliding across the dark blue sunglasses lenses
            float lensMask = texture2D(uSpecMap, vUv).r;
            if (lensMask > 0.02) {
              vec3 H1 = normalize(L + V);
              float spec1 = pow(max(dot(N, H1), 0.0), 34.0);
              vec3 L2 = normalize(vec3(-0.6, 0.55, 0.65));
              vec3 H2 = normalize(L2 + V);
              float spec2 = pow(max(dot(N, H2), 0.0), 22.0);
              vec3 glint = mix(vec3(0.82, 0.93, 1.0), uAccent, 0.42);
              col += glint * (spec1 * 0.52 + spec2 * 0.22) * lensMask;
            }

            gl_FragColor = vec4(col, tex.a);
          }
        `,
      });

      this.headMesh = new THREE.Mesh(headGeo, headMat);
      // Counter-offset so the head texture aligns pixel-perfectly with the torso at rest (0,0),
      // while pivoting cleanly around the anatomical neck/skull joint!
      this.headMesh.position.set(0, -(neckJointY + headJointOffsetY), -0.01);
      this.headPivot.add(this.headMesh);

      return true;
    } catch (err) {
      console.warn('WebGL 3D character init failed, using 2D fallback:', err);
      return false;
    }
  }

  /* =========================================================
     2D FALLBACK (STATIONARY TORSO + PIVOTING HEAD)
     ========================================================= */
  initFallback2D() {
    this.ctx = this.canvas.getContext('2d');
    this.fbTorso = new Image();
    this.fbHead = new Image();
    this.fbTorsoLoaded = false;
    this.fbHeadLoaded = false;
    this.fbTorso.onload = () => { this.fbTorsoLoaded = true; };
    this.fbHead.onload = () => { this.fbHeadLoaded = true; };
    this.fbTorso.src = this.torsoSrc;
    this.fbHead.src = this.headSrc;
  }

  resize() {
    const parent = this.canvas.parentElement;
    this.w = (parent && parent.clientWidth) || window.innerWidth;
    this.h = (parent && parent.clientHeight) || window.innerHeight;

    if (this.useWebGL && this.renderer && this.camera) {
      this.renderer.setSize(this.w, this.h, false);
      this.camera.aspect = this.w / this.h;
      this.camera.updateProjectionMatrix();

      // Compute visible world height at z=0 so character always anchors flush to bottom
      const vFov = (this.camera.fov * Math.PI) / 180;
      const visibleH = 2 * Math.tan(vFov / 2) * this.camera.position.z;
      const visibleW = visibleH * this.camera.aspect;

      // Occupy ~92% of viewport height on desktop, clamped cleanly on narrow mobile screens
      let targetH = visibleH * 0.94;
      let scale = targetH / this.planeH;
      if (this.planeW * scale > visibleW * 1.18) {
        scale = (visibleW * 1.18) / this.planeW;
      }
      this.baseScale = scale;
      this.characterRoot.scale.set(scale, scale, scale);
      // Anchor bottom edge of the torso plane flush to the bottom of the viewport
      const bottomY = -visibleH / 2 + (this.planeH * scale) / 2 - 0.02;
      this.baseRootY = bottomY;
      this.characterRoot.position.set(0, bottomY, 0);
    } else if (this.ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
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

  animate() {
    requestAnimationFrame(() => this.animate());

    this.time += 0.016;
    this.pulse *= 0.94;

    // Spring-damped cursor tracking (gives realistic head weight & smooth settle)
    const combinedTargetY = Math.max(-1, Math.min(1, this.targetY + this.scrollBiasY));
    const stiffness = 0.085;
    const damping = 0.74;

    this.velX = (this.velX + (this.targetX - this.currX) * stiffness) * damping;
    this.velY = (this.velY + (combinedTargetY - this.currY) * stiffness) * damping;
    this.currX += this.velX;
    this.currY += this.velY;

    // Smooth accent color lerp
    for (let i = 0; i < 3; i++) {
      this.accentRgb[i] += (this.targetRgb[i] - this.accentRgb[i]) * 0.08;
    }

    if (this.useWebGL) {
      this.renderWebGL();
    } else {
      this.renderFallback2D();
    }
  }

  renderWebGL() {
    const r = this.accentRgb[0] / 255;
    const g = this.accentRgb[1] / 255;
    const b = this.accentRgb[2] / 255;

    // Subtle organic idle motion (gentle breathing + micro-sway)
    const breath = Math.sin(this.time * 1.45);
    const idleYaw = Math.sin(this.time * 0.65) * 0.025;
    const idlePitch = Math.cos(this.time * 0.85) * 0.015;

    // Torso stays 100% anchored — only an ultra-subtle chest breathing expand
    this.torsoGroup.scale.set(1 + breath * 0.003, 1 + breath * 0.006, 1);

    // Total 3D head+neck rotation angles toward cursor:
    //   Yaw (left/right): up to ~25 deg (0.44 rad)
    //   Pitch (up/down):  up to ~17 deg (0.30 rad)
    const totalYaw = this.currX * 0.44 + idleYaw;
    const totalPitch = this.currY * 0.30 + idlePitch;
    const naturalRoll = -totalYaw * 0.14;

    // Anatomical hierarchy:
    //   Neck absorbs ~35% of rotation + tiny natural vertical bob
    this.neckPivot.rotation.y = totalYaw * 0.35;
    this.neckPivot.rotation.x = totalPitch * 0.35;
    this.neckPivot.rotation.z = naturalRoll * 0.3;
    this.neckPivot.position.y = -0.70 + breath * 0.008;

    //   Head absorbs ~65% of rotation + subtle forward chin tuck when looking down
    this.headPivot.rotation.y = totalYaw * 0.65;
    this.headPivot.rotation.x = totalPitch * 0.65;
    this.headPivot.rotation.z = naturalRoll * 0.7;

    // Update studio lighting & dynamic sunglasses reflection direction
    this.glowUniforms.uColor.value.set(r, g, b);
    this.glowUniforms.uPulse.value = this.pulse;
    this.glowUniforms.uOffset.value.set(-this.currX * 0.05, this.currY * 0.03);

    this.torsoUniforms.uAccent.value.set(r, g, b);
    this.torsoUniforms.uPulse.value = this.pulse;

    this.headUniforms.uAccent.value.set(r, g, b);
    this.headUniforms.uPulse.value = this.pulse;
    this.headUniforms.uLightDir.value
      .set(0.45 + this.currX * 0.45, 0.42 - this.currY * 0.35, 0.82)
      .normalize();

    this.renderer.render(this.scene, this.camera);
  }

  renderFallback2D() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    if (!this.fbTorsoLoaded || !this.fbHeadLoaded) return;

    const aspect = 640 / 480;
    let drawH = h * 0.92;
    let drawW = drawH * aspect;
    if (drawW > w * 1.18) {
      drawW = w * 1.18;
      drawH = drawW / aspect;
    }
    const drawX = (w - drawW) / 2;
    const drawY = h - drawH + 6;

    // Draw stationary torso first
    ctx.drawImage(this.fbTorso, drawX, drawY, drawW, drawH);

    // Pivot ONLY head around neck joint (50% X, 76% Y)
    const pivotX = drawX + drawW * 0.5;
    const pivotY = drawY + drawH * 0.76;
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(-this.currX * 0.07);
    ctx.translate(this.currX * 10, this.currY * 7);
    ctx.drawImage(this.fbHead, -drawW * 0.5, -drawH * 0.76, drawW, drawH);
    ctx.restore();
  }
}

window.CharacterGazeEngine = CharacterGazeEngine;
