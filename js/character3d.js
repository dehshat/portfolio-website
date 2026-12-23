import * as THREE from 'three';

/**
 * High-Level Procedural 3D Rigged Character Bust (A.R.I.A.-inspired)
 * Sculpted to match the user's stylized portrait:
 * - Warm tan skin, spiky matte-black hair with cobalt-blue crown highlight
 * - Thick matte-black glasses with reflective physical glass lenses
 * - Independently tracking 3D eyeballs + blinking eyelids + arched eyebrow
 * - Sculpted chin-strap beard, mustache stubble, confident smirk, navy tee
 * - Smooth spring-damped head, neck, torso, and eye cursor + scroll tracking
 */
export class Character3DStage {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.onTelemetry = options.onTelemetry || (() => {});

    this.normX = 0;
    this.normY = 0;
    this.scrollBiasY = 0;
    this.isHovered = false;
    this.accentColor = new THREE.Color('#06b6d4');
    this.targetAccentColor = new THREE.Color('#06b6d4');

    // Animation state
    this.headYaw = 0;
    this.headPitch = 0;
    this.headRoll = 0;
    this.eyeYaw = 0;
    this.eyePitch = 0;
    this.torsoYaw = 0;

    // Blink & expression state
    this.blinkProgress = 0;
    this.isBlinking = false;
    this.nextBlinkTime = 2.4;
    this.browBoost = 0;
    this.nodImpulse = 0;

    // Micro-saccade state
    this.saccadeX = 0;
    this.saccadeY = 0;
    this.nextSaccadeTime = 1.8;

    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.initRenderer();
    this.initScene();
    this.initLights();
    this.buildCharacter();
    this.buildFloatingTechRings();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(31, 1, 0.1, 100);
    this.camera.position.set(0, 0.18, 5.4);
    this.camera.lookAt(0, 0.08, 0);
  }

  initLights() {
    // Soft studio ambient fill
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x111827, 0.95);
    this.scene.add(hemi);

    // Warm key light (front-left)
    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.05);
    keyLight.position.set(-2.6, 3.2, 4.2);
    this.scene.add(keyLight);

    // Soft cool fill (front-right)
    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.65);
    fillLight.position.set(2.8, 0.6, 2.5);
    this.scene.add(fillLight);

    // Dynamic accent rim light (back-right) — shifts with project dock!
    this.rimLightRight = new THREE.PointLight(0x06b6d4, 9.5, 12, 1.6);
    this.rimLightRight.position.set(2.4, 1.4, -1.8);
    this.scene.add(this.rimLightRight);

    // Dynamic accent rim light (back-left)
    this.rimLightLeft = new THREE.PointLight(0x22d3ee, 6.5, 11, 1.6);
    this.rimLightLeft.position.set(-2.5, -0.3, -1.6);
    this.scene.add(this.rimLightLeft);

    // Subtle under-chin bounce glow
    this.bounceLight = new THREE.PointLight(0x06b6d4, 3.2, 8, 2);
    this.bounceLight.position.set(0, -1.8, 2.2);
    this.scene.add(this.bounceLight);
  }

  createRoundedRectFrame(outerW, outerH, innerW, innerH, radius, depth) {
    const makeRoundedPath = (w, h, r) => {
      const shape = new THREE.Shape();
      const hw = w / 2;
      const hh = h / 2;
      shape.moveTo(-hw + r, -hh);
      shape.lineTo(hw - r, -hh);
      shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
      shape.lineTo(hw, hh - r);
      shape.quadraticCurveTo(hw, hh, hw - r, hh);
      shape.lineTo(-hw + r, hh);
      shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
      shape.lineTo(-hw, -hh + r);
      shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      return shape;
    };

    const outer = makeRoundedPath(outerW, outerH, radius);
    const hole = makeRoundedPath(innerW, innerH, Math.max(0.02, radius - 0.03));
    outer.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(outer, {
      depth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    });
    geo.center();
    return geo;
  }

  buildCharacter() {
    this.characterRoot = new THREE.Group();
    this.characterRoot.position.y = -0.18;
    this.scene.add(this.characterRoot);

    // ---- Shared Materials ----
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe29252,
      roughness: 0.56,
      metalness: 0.04,
    });

    const skinShadowMat = new THREE.MeshStandardMaterial({
      color: 0xb56934,
      roughness: 0.68,
      metalness: 0.02,
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x11131b,
      roughness: 0.42,
      metalness: 0.12,
    });

    const blueHighlightMat = new THREE.MeshStandardMaterial({
      color: 0x2e6de0,
      emissive: 0x12337a,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.18,
    });

    const beardMat = new THREE.MeshStandardMaterial({
      color: 0x5c3820,
      roughness: 0.86,
      metalness: 0.02,
    });

    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x252d56,
      roughness: 0.72,
      metalness: 0.08,
    });

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0d0f15,
      roughness: 0.24,
      metalness: 0.35,
    });

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.16,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
    });

    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf4f0e8,
      roughness: 0.2,
      metalness: 0.02,
    });

    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x090b10,
      roughness: 0.12,
      metalness: 0.15,
    });

    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // =========================================================
    // 1. TORSO & SHOULDERS (Navy T-Shirt Bust)
    // =========================================================
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, -1.12, 0);
    this.characterRoot.add(this.torsoGroup);

    const torsoGeo = new THREE.CylinderGeometry(0.68, 1.12, 1.05, 36);
    torsoGeo.scale(1.22, 1, 0.72);
    const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
    torsoMesh.position.y = -0.15;
    this.torsoGroup.add(torsoMesh);

    const shoulderGeo = new THREE.SphereGeometry(0.52, 28, 24);
    shoulderGeo.scale(1.18, 0.78, 0.84);
    const leftShoulder = new THREE.Mesh(shoulderGeo, shirtMat);
    leftShoulder.position.set(-0.88, 0.06, -0.02);
    leftShoulder.rotation.z = 0.22;
    this.torsoGroup.add(leftShoulder);

    const rightShoulder = new THREE.Mesh(shoulderGeo, shirtMat);
    rightShoulder.position.set(0.88, 0.06, -0.02);
    rightShoulder.rotation.z = -0.22;
    this.torsoGroup.add(rightShoulder);

    const collarGeo = new THREE.TorusGeometry(0.42, 0.075, 16, 36);
    const collarMesh = new THREE.Mesh(collarGeo, shirtMat);
    collarMesh.rotation.x = Math.PI / 2 + 0.14;
    collarMesh.position.set(0, 0.36, 0.04);
    this.torsoGroup.add(collarMesh);

    // =========================================================
    // 2. NECK JOINT
    // =========================================================
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, -0.68, 0.02);
    this.characterRoot.add(this.neckGroup);

    const neckGeo = new THREE.CylinderGeometry(0.28, 0.33, 0.62, 28);
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    neckMesh.position.y = 0.18;
    this.neckGroup.add(neckMesh);

    const neckShadowGeo = new THREE.ConeGeometry(0.26, 0.32, 18);
    const neckShadow = new THREE.Mesh(neckShadowGeo, skinShadowMat);
    neckShadow.rotation.x = Math.PI;
    neckShadow.position.set(0, 0.32, 0.16);
    neckShadow.scale.set(1.0, 1.0, 0.55);
    this.neckGroup.add(neckShadow);

    // =========================================================
    // 3. HEAD RIG (Pivots naturally on top of neck)
    // =========================================================
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.56, 0.02);
    this.neckGroup.add(this.headGroup);

    const headProfile = [
      new THREE.Vector2(0.0, -0.78),
      new THREE.Vector2(0.22, -0.75),
      new THREE.Vector2(0.46, -0.60),
      new THREE.Vector2(0.66, -0.34),
      new THREE.Vector2(0.76, -0.02),
      new THREE.Vector2(0.80, 0.32),
      new THREE.Vector2(0.77, 0.62),
      new THREE.Vector2(0.62, 0.84),
      new THREE.Vector2(0.32, 0.96),
      new THREE.Vector2(0.0, 0.99),
    ];
    const headGeo = new THREE.LatheGeometry(headProfile, 44);
    headGeo.scale(0.96, 1.0, 0.93);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.position.y = 0.24;
    this.headGroup.add(headMesh);

    // Ears
    [-1, 1].forEach((side) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.77, 0.20, -0.04);
      earGroup.rotation.y = side * -0.18;
      earGroup.rotation.z = side * -0.08;

      const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 20), skinMat);
      outerEar.scale.set(0.55, 1.15, 0.75);
      earGroup.add(outerEar);

      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), skinShadowMat);
      innerEar.scale.set(0.45, 0.85, 0.55);
      innerEar.position.set(side * 0.03, 0, 0.05);
      earGroup.add(innerEar);

      this.headGroup.add(earGroup);
    });

    // Sculpted Chin-Strap Beard
    const beardProfile = [
      new THREE.Vector2(0.0, -0.80),
      new THREE.Vector2(0.24, -0.77),
      new THREE.Vector2(0.48, -0.61),
      new THREE.Vector2(0.68, -0.34),
      new THREE.Vector2(0.75, -0.10),
    ];
    const beardGeo = new THREE.LatheGeometry(beardProfile, 36, -Math.PI * 0.62, Math.PI * 1.24);
    beardGeo.scale(0.985, 1.0, 0.96);
    const beardMesh = new THREE.Mesh(beardGeo, beardMat);
    beardMesh.position.y = 0.24;
    beardMesh.rotation.y = -Math.PI / 2;
    this.headGroup.add(beardMesh);

    // Subtle stubble dashes above upper lip
    const stubbleOffsets = [-0.14, -0.09, -0.04, 0.04, 0.09, 0.14];
    stubbleOffsets.forEach((sx) => {
      const dash = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.035, 4, 8), beardMat);
      dash.position.set(sx, -0.09, 0.675 - Math.abs(sx) * 0.12);
      dash.rotation.z = -0.18;
      this.headGroup.add(dash);
    });

    // Stylized Sculpted Nose
    const noseGeo = new THREE.ConeGeometry(0.085, 0.24, 16);
    const noseMesh = new THREE.Mesh(noseGeo, skinMat);
    noseMesh.position.set(0, 0.10, 0.75);
    noseMesh.rotation.x = Math.PI * 0.14;
    noseMesh.scale.set(0.82, 1.0, 0.95);
    this.headGroup.add(noseMesh);

    // Confident Asymmetric Smirk
    const mouthCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.16, -0.21, 0.635),
      new THREE.Vector3(0.02, -0.215, 0.675),
      new THREE.Vector3(0.19, -0.165, 0.625)
    );
    const mouthGeo = new THREE.TubeGeometry(mouthCurve, 20, 0.018, 10, false);
    const mouthMesh = new THREE.Mesh(mouthGeo, frameMat);
    this.headGroup.add(mouthMesh);

    // =========================================================
    // 4. INDEPENDENT 3D EYES + BLINKING EYELIDS
    // =========================================================
    this.eyeGroups = [];
    this.upperLids = [];

    [-1, 1].forEach((side) => {
      const socketGroup = new THREE.Group();
      socketGroup.position.set(side * 0.28, 0.29, 0.62);
      this.headGroup.add(socketGroup);

      const eyePivot = new THREE.Group();
      socketGroup.add(eyePivot);

      const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.145, 28, 28), scleraMat);
      eyePivot.add(eyeball);

      const iris = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.42),
        new THREE.MeshStandardMaterial({ color: 0x1a1e2e, roughness: 0.15 })
      );
      iris.rotation.x = Math.PI / 2;
      iris.position.z = 0.082;
      eyePivot.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 18), pupilMat);
      pupil.scale.set(1, 1, 0.45);
      pupil.position.z = 0.138;
      eyePivot.add(pupil);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), catchlightMat);
      catchlight.position.set(0.022, 0.022, 0.152);
      eyePivot.add(catchlight);

      const lidGeo = new THREE.SphereGeometry(0.156, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
      const upperLid = new THREE.Mesh(lidGeo, skinMat);
      upperLid.rotation.x = -0.42;
      socketGroup.add(upperLid);

      const lowerLidGeo = new THREE.SphereGeometry(0.153, 24, 12, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32);
      const lowerLid = new THREE.Mesh(lowerLidGeo, skinMat);
      socketGroup.add(lowerLid);

      this.eyeGroups.push(eyePivot);
      this.upperLids.push(upperLid);
    });

    // =========================================================
    // 5. EXPRESSIVE EYEBROWS (Right brow subtly cocked!)
    // =========================================================
    const leftBrowCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.44, 0.50, 0.67),
      new THREE.Vector3(-0.26, 0.54, 0.72),
      new THREE.Vector3(-0.10, 0.49, 0.72)
    );
    this.leftBrow = new THREE.Mesh(new THREE.TubeGeometry(leftBrowCurve, 16, 0.036, 10, false), hairMat);
    this.headGroup.add(this.leftBrow);

    const rightBrowCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.10, 0.50, 0.72),
      new THREE.Vector3(0.29, 0.61, 0.72),
      new THREE.Vector3(0.45, 0.53, 0.66)
    );
    this.rightBrow = new THREE.Mesh(new THREE.TubeGeometry(rightBrowCurve, 16, 0.036, 10, false), hairMat);
    this.headGroup.add(this.rightBrow);

    // =========================================================
    // 6. SIGNATURE THICK BLACK GLASSES WITH PHYSICAL LENSES
    // =========================================================
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, 0.28, 0.79);
    this.headGroup.add(glassesGroup);

    const frameGeo = this.createRoundedRectFrame(0.46, 0.32, 0.36, 0.22, 0.065, 0.045);
    const lensGeo = new THREE.PlaneGeometry(0.37, 0.23);

    [-1, 1].forEach((side) => {
      const rim = new THREE.Mesh(frameGeo, frameMat);
      rim.position.x = side * 0.285;
      rim.rotation.y = side * -0.1;
      glassesGroup.add(rim);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(side * 0.285, 0, 0.005);
      lens.rotation.y = side * -0.1;
      glassesGroup.add(lens);

      const armGeo = new THREE.BoxGeometry(0.038, 0.048, 0.78);
      const arm = new THREE.Mesh(armGeo, frameMat);
      arm.position.set(side * 0.54, 0.05, -0.39);
      arm.rotation.y = side * 0.24;
      glassesGroup.add(arm);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.052, 0.048), frameMat);
    bridge.position.set(0, 0.045, 0.01);
    glassesGroup.add(bridge);

    // =========================================================
    // 7. STYLIZED SPIKY BLACK HAIR + COBALT-BLUE HIGHLIGHT
    // =========================================================
    const hairGroup = new THREE.Group();
    hairGroup.position.y = 0.24;
    this.headGroup.add(hairGroup);

    const hairCapGeo = new THREE.SphereGeometry(0.835, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.62);
    hairCapGeo.scale(0.98, 1.03, 0.98);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.16, -0.05);
    hairCap.rotation.x = -0.22;
    hairGroup.add(hairCap);

    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.76, 28, 22), hairMat);
    backHair.scale.set(0.96, 1.05, 0.85);
    backHair.position.set(0, 0.12, -0.22);
    hairGroup.add(backHair);

    [-1, 1].forEach((side) => {
      const sideTuft = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.52, 12), hairMat);
      sideTuft.position.set(side * 0.72, 0.16, 0.12);
      sideTuft.rotation.z = side * 0.26;
      sideTuft.rotation.x = Math.PI + 0.1;
      hairGroup.add(sideTuft);
    });

    const spikes = [
      { pos: [-0.46, 0.64, 0.52], rot: [0.65, -0.3, 0.55], scale: [0.22, 0.56, 0.18], blue: false },
      { pos: [-0.18, 0.72, 0.58], rot: [0.78, -0.1, 0.32], scale: [0.24, 0.62, 0.18], blue: false },
      { pos: [0.14, 0.74, 0.56], rot: [0.75, 0.15, -0.22], scale: [0.25, 0.60, 0.18], blue: false },
      { pos: [0.44, 0.66, 0.48], rot: [0.62, 0.35, -0.52], scale: [0.22, 0.54, 0.18], blue: false },
      { pos: [-0.55, 0.88, 0.08], rot: [0.1, 0, 0.82], scale: [0.24, 0.68, 0.22], blue: false },
      { pos: [-0.22, 1.04, 0.06], rot: [0.05, 0, 0.38], scale: [0.28, 0.78, 0.24], blue: false },
      { pos: [0.18, 1.06, 0.02], rot: [-0.05, 0, -0.32], scale: [0.30, 0.84, 0.24], blue: false },
      { pos: [0.56, 0.86, 0.06], rot: [0.05, 0, -0.78], scale: [0.24, 0.68, 0.22], blue: false },
      { pos: [0.68, 0.52, -0.02], rot: [0, 0, -1.15], scale: [0.20, 0.52, 0.20], blue: false },
      { pos: [-0.68, 0.52, -0.02], rot: [0, 0, 1.15], scale: [0.20, 0.52, 0.20], blue: false },
      { pos: [0.34, 0.90, 0.32], rot: [0.36, 0.22, -0.68], scale: [0.15, 0.56, 0.13], blue: true },
      { pos: [0.46, 0.78, 0.28], rot: [0.32, 0.26, -0.82], scale: [0.12, 0.42, 0.11], blue: true },
    ];

    const spikeGeo = new THREE.ConeGeometry(0.5, 1.0, 12);
    spikes.forEach((s) => {
      const m = new THREE.Mesh(spikeGeo, s.blue ? blueHighlightMat : hairMat);
      m.position.set(...s.pos);
      m.rotation.set(...s.rot);
      m.scale.set(...s.scale);
      hairGroup.add(m);
    });
  }

  buildFloatingTechRings() {
    const ringGeo1 = new THREE.TorusGeometry(1.72, 0.012, 12, 96);
    this.ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.38,
    });
    this.techRing1 = new THREE.Mesh(ringGeo1, this.ringMat1);
    this.techRing1.position.set(0, 0.05, -0.95);
    this.scene.add(this.techRing1);

    const ringGeo2 = new THREE.TorusGeometry(2.05, 0.008, 12, 96);
    this.ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.2,
    });
    this.techRing2 = new THREE.Mesh(ringGeo2, this.ringMat2);
    this.techRing2.position.set(0, 0.05, -1.25);
    this.techRing2.rotation.x = 0.45;
    this.scene.add(this.techRing2);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('click', () => {
      this.triggerReaction(true);
    });
  }

  setPointer(nx, ny) {
    this.normX = Math.max(-1, Math.min(1, nx));
    this.normY = Math.max(-1, Math.min(1, ny));
  }

  setScrollBias(biasY) {
    this.scrollBiasY = Math.max(0, Math.min(0.8, biasY));
  }

  setAccentColor(hex) {
    this.targetAccentColor.set(hex);
    this.triggerReaction(false);
  }

  triggerReaction(withNod = false) {
    this.browBoost = 1.0;
    if (withNod) {
      this.nodImpulse = 0.24;
      this.isBlinking = true;
      this.blinkProgress = 0;
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || 460;
    const h = parent.clientHeight || 500;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    this.accentColor.lerp(this.targetAccentColor, 0.08);
    this.rimLightRight.color.copy(this.accentColor);
    this.rimLightLeft.color.copy(this.accentColor);
    this.bounceLight.color.copy(this.accentColor);
    this.ringMat1.color.copy(this.accentColor);
    this.ringMat2.color.copy(this.accentColor);

    if (this.elapsed > this.nextSaccadeTime) {
      this.saccadeX = (Math.random() - 0.5) * 0.06;
      this.saccadeY = (Math.random() - 0.5) * 0.04;
      this.nextSaccadeTime = this.elapsed + 1.4 + Math.random() * 2.2;
    }

    const combinedY = Math.max(-1, Math.min(1, this.normY + this.scrollBiasY));

    const targetHeadYaw = this.normX * 0.46;
    const targetHeadPitch = combinedY * 0.30 + this.nodImpulse;
    const targetHeadRoll = -this.normX * 0.08;

    const targetEyeYaw = this.normX * 0.52 + this.saccadeX;
    const targetEyePitch = combinedY * 0.34 + this.saccadeY;

    const targetTorsoYaw = this.normX * 0.14;

    const eyeEase = 1 - Math.pow(0.001, dt);
    const headEase = 1 - Math.pow(0.015, dt);
    const torsoEase = 1 - Math.pow(0.05, dt);

    this.eyeYaw += (targetEyeYaw - this.eyeYaw) * eyeEase;
    this.eyePitch += (targetEyePitch - this.eyePitch) * eyeEase;

    this.headYaw += (targetHeadYaw - this.headYaw) * headEase;
    this.headPitch += (targetHeadPitch - this.headPitch) * headEase;
    this.headRoll += (targetHeadRoll - this.headRoll) * headEase;

    this.torsoYaw += (targetTorsoYaw - this.torsoYaw) * torsoEase;

    this.nodImpulse *= 0.88;
    this.browBoost *= 0.92;

    const breath = Math.sin(this.elapsed * 1.9);
    this.characterRoot.position.y = -0.18 + breath * 0.032;

    this.torsoGroup.rotation.y = this.torsoYaw;
    this.neckGroup.rotation.y = this.headYaw * 0.38;
    this.neckGroup.rotation.x = this.headPitch * 0.32;

    this.headGroup.rotation.y = this.headYaw * 0.62 + Math.sin(this.elapsed * 0.9) * 0.018;
    this.headGroup.rotation.x = this.headPitch * 0.68 + breath * 0.015;
    this.headGroup.rotation.z = this.headRoll;

    const relEyeYaw = THREE.MathUtils.clamp(this.eyeYaw - this.headYaw * 0.45, -0.36, 0.36);
    const relEyePitch = THREE.MathUtils.clamp(this.eyePitch - this.headPitch * 0.4, -0.25, 0.25);

    this.eyeGroups.forEach((eye) => {
      eye.rotation.y = relEyeYaw;
      eye.rotation.x = relEyePitch;
    });

    if (!this.isBlinking && this.elapsed >= this.nextBlinkTime) {
      this.isBlinking = true;
      this.blinkProgress = 0;
    }

    let lidAngle = -0.42;
    if (this.isBlinking) {
      this.blinkProgress += dt * 11.5;
      const blinkCurve = Math.sin(Math.min(this.blinkProgress, Math.PI));
      lidAngle = -0.42 + blinkCurve * 1.48;
      if (this.blinkProgress >= Math.PI) {
        this.isBlinking = false;
        this.nextBlinkTime = this.elapsed + 2.6 + Math.random() * 3.4;
      }
    }
    this.upperLids.forEach((lid) => {
      lid.rotation.x = lidAngle;
    });

    if (this.rightBrow) {
      this.rightBrow.position.y = this.browBoost * 0.045;
    }

    this.techRing1.rotation.z = this.elapsed * 0.16;
    this.techRing1.rotation.y = -this.headYaw * 0.35;
    this.techRing1.rotation.x = 0.22 - this.headPitch * 0.28;

    this.techRing2.rotation.z = -this.elapsed * 0.11;
    this.techRing2.rotation.y = this.headYaw * 0.25;

    this.onTelemetry({
      yawDeg: THREE.MathUtils.radToDeg(this.headYaw),
      pitchDeg: THREE.MathUtils.radToDeg(this.headPitch),
      blinking: this.isBlinking,
    });

    this.renderer.render(this.scene, this.camera);
  }
}

window.Character3DStage = Character3DStage;
window.dispatchEvent(new CustomEvent('character3d:ready'));
