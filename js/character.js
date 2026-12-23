/**
 * Real-time 3D character.
 *
 * Geometry comes from assets/character.bin (mesh + hair guides, gzip).
 * Everything else happens here: strand hair, skin shading, studio lighting,
 * and a spring-driven head/neck rig that follows the pointer.
 */
import * as THREE from './vendor/three.module.min.js';

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */

async function fetchPack(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`character.bin: HTTP ${res.status}`);
  let buf = await res.arrayBuffer();
  const magic = new Uint8Array(buf, 0, 2);
  if (magic[0] === 0x1f && magic[1] === 0x8b) {
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    buf = await new Response(stream).arrayBuffer();
  }
  const headLen = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLen)));
  const base = 4 + headLen;
  const types = {
    uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array,
  };
  const get = (name) => {
    const a = head.a[name];
    return new types[a.t](buf, base + a.o, a.n);
  };
  const { lo, sc } = head;

  // positions: per-axis delta-coded uint16
  const positions = (name) => {
    const q = get(name);
    const n = q.length / 3;
    const out = new Float32Array(n * 3);
    for (let k = 0; k < 3; k++) {
      let acc = 0;
      for (let i = 0; i < n; i++) {
        acc = (acc + q[k * n + i]) & 0xffff;
        out[i * 3 + k] = acc * sc + lo[k];
      }
    }
    return out;
  };
  // indices: zigzag delta-coded
  const indices = (name) => {
    const q = get(name);
    const out = new Uint32Array(q.length);
    let acc = 0;
    for (let i = 0; i < q.length; i++) {
      acc += (q[i] >>> 1) ^ -(q[i] & 1);
      out[i] = acc;
    }
    return out;
  };
  return { head, get, positions, indices };
}

/* ------------------------------------------------------------------ */
/* Shared rig (GLSL)                                                   */
/* ------------------------------------------------------------------ */

const RIG = /* glsl */ `
  uniform vec3 uRot;      // yaw, pitch, roll
  uniform vec2 uMorph;    // smile, brow
  uniform float uBreath;
  const vec3 PIVOT = vec3(0.0, 7.02, 0.34);
  float rigWeight(vec3 p) { return smoothstep(6.28, 6.98, p.y + 0.4 * (p.z - 0.85)); }
  mat3 rigMatrix(float w) {
    vec3 a = uRot * w;
    float cy = cos(a.x), sy = sin(a.x), cx = cos(a.y), sx = sin(a.y), cz = cos(a.z), sz = sin(a.z);
    mat3 ry = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy);
    mat3 rx = mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
    mat3 rz = mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.);
    return ry * rx * rz;
  }
  vec3 breathe(vec3 p) {
    float k = smoothstep(7.2, 5.2, p.y);
    return p + vec3(p.x * 0.006 * k, 0.012, 0.022 * k) * uBreath;
  }
  vec3 rigPos(vec3 p, mat3 r) { return breathe(r * (p - PIVOT) + PIVOT); }
`;

/** Injects the rig (and optional extras) into a built-in material. */
function rigged(material, uniforms, { mode = 'rigid', fragment } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const morph = mode === 'skin'
      ? 'attribute vec3 aSmile; attribute vec3 aBrow;'
      : '';
    const weight = { rigid: '1.0', skin: 'rigWeight(rest)', body: '0.0' }[mode];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${RIG}
        ${morph}
        attribute float aAO;
        varying float vAO;
        varying vec3 vRest;`)
      .replace('#include <beginnormal_vertex>', `
        vec3 rest = position;
        mat3 rigR = rigMatrix(${weight});
        vec3 objectNormal = rigR * normal;`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        ${mode === 'skin' ? 'transformed += aSmile * uMorph.x + aBrow * uMorph.y;' : ''}
        transformed = rigPos(transformed, rigMatrix(${weight.replace('rest', 'position')}));
        vAO = aAO; vRest = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vAO; varying vec3 vRest;`);
    if (fragment) shader.fragmentShader = fragment(shader.fragmentShader);
  };
  material.customProgramCacheKey = () => `${material.type}-${mode}-${material.name}`;
  return material;
}

const NOISE = /* glsl */ `
  float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 bumpNormal(vec3 n, vec3 vp, float h, float k){
    vec3 dx = dFdx(vp), dy = dFdy(vp); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - k * g);
  }
`;

const AO_FRAGMENT = /* glsl */ `
  float aoV = vAO;
  reflectedLight.indirectDiffuse *= aoV;
  reflectedLight.indirectSpecular *= smoothstep(0.0, 0.8, aoV);
  reflectedLight.directDiffuse *= mix(0.55, 1.0, aoV);
  reflectedLight.directSpecular *= mix(0.25, 1.0, aoV);
`;

const skinFragment = (src) => src
  .replace('#include <common>', `#include <common>\n${NOISE}`)
  // light bleeds past the terminator, red furthest: a cheap subsurface look
  .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
    'vec3 irradiance = dotNL * directLight.color;',
    `vec3 irradiance = dotNL * directLight.color;
     float rawNL = dot(geometryNormal, directLight.direction);
     vec3 wrapW = vec3(0.42, 0.16, 0.09);
     vec3 sss = clamp((vec3(rawNL) + wrapW) / (1.0 + wrapW), 0.0, 1.0);`,
  ).replace(
    'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
    'reflectedLight.directDiffuse += sss * sss * directLight.color * BRDF_Lambert( material.diffuseColor );',
  ))
  .replace('#include <normal_fragment_maps>', `
     float pf = 1.0 - smoothstep(0.004, 0.02, length(fwidth(vRest)));
     normal = bumpNormal(normal, -vViewPosition, vnoise(vRest * 85.0) + 0.5 * vnoise(vRest * 170.0), 0.0005 * pf);`)
  .replace('#include <aomap_fragment>', AO_FRAGMENT);

const clothFragment = (rib) => (src) => src
  .replace('#include <common>', `#include <common>\n${NOISE}`)
  .replace('#include <normal_fragment_maps>', rib ? '' : `
     vec2 kn = vec2(vRest.x, vRest.y + vRest.z * 0.5) * 150.0;
     float kf = 1.0 - smoothstep(0.35, 1.3, max(fwidth(kn.x), fwidth(kn.y)));
     float knit = sin(kn.x) * sin(kn.y + 1.6 * abs(sin(kn.x * 0.5)));
     normal = bumpNormal(normal, -vViewPosition, knit, 0.0016 * kf);
     normal = bumpNormal(normal, -vViewPosition, vnoise(vRest * 5.0), 0.02);`)
  .replace('#include <aomap_fragment>', AO_FRAGMENT);

const plainFragment = (src) => src.replace('#include <aomap_fragment>', AO_FRAGMENT);

// navy at the brow, brighter towards the cheek, like tinted glass over skin
const lensFragment = (src) => src.replace('#include <aomap_fragment>', `
  float g = smoothstep(8.06, 7.68, vRest.y);
  totalEmissiveRadiance += mix(vec3(0.0015, 0.0025, 0.016), vec3(0.010, 0.024, 0.15), g);`);

/* ------------------------------------------------------------------ */
/* Strands                                                             */
/* ------------------------------------------------------------------ */

function strandGeometry(count, segs) {
  const nv = count * (segs + 1) * 2;
  const g = {
    pos: new Float32Array(nv * 3),
    tan: new Int8Array(nv * 4),
    out: new Int8Array(nv * 4),
    info: new Uint8Array(nv * 4), // t, ao, random, width
    side: new Int8Array(nv * 2),
    smile: new Int8Array(nv * 4),
    index: new Uint32Array(count * segs * 6),
    v: 0, i: 0,
  };
  return g;
}

function pushStrand(g, pts, n, normal, ao, rnd, width, kind, smile, brow) {
  const start = g.v;
  for (let j = 0; j < n; j++) {
    const a = Math.max(0, j - 1) * 3;
    const b = Math.min(n - 1, j + 1) * 3;
    let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2];
    const l = 127 / (Math.hypot(tx, ty, tz) || 1);
    tx *= l; ty *= l; tz *= l;
    const t = j / (n - 1);
    for (let s = -1; s <= 1; s += 2) {
      const v = g.v++;
      g.pos[v * 3] = pts[j * 3]; g.pos[v * 3 + 1] = pts[j * 3 + 1]; g.pos[v * 3 + 2] = pts[j * 3 + 2];
      g.tan[v * 4] = tx; g.tan[v * 4 + 1] = ty; g.tan[v * 4 + 2] = tz;
      g.out[v * 4] = normal[0] * 127; g.out[v * 4 + 1] = normal[1] * 127; g.out[v * 4 + 2] = normal[2] * 127;
      g.info[v * 4] = t * 255; g.info[v * 4 + 1] = ao(t) * 255; g.info[v * 4 + 2] = rnd * 255; g.info[v * 4 + 3] = width * 255;
      g.side[v * 2] = s; g.side[v * 2 + 1] = kind;
      g.smile[v * 4] = smile[0]; g.smile[v * 4 + 1] = smile[1]; g.smile[v * 4 + 2] = smile[2]; g.smile[v * 4 + 3] = brow;
    }
    if (j < n - 1) {
      const k = start + j * 2;
      g.index.set([k, k + 1, k + 2, k + 1, k + 3, k + 2], g.i);
      g.i += 6;
    }
  }
}

function finishStrands(g) {
  const geo = new THREE.BufferGeometry();
  const add = (name, arr, size, norm) => geo.setAttribute(name, new THREE.BufferAttribute(arr, size, norm));
  add('position', g.pos, 3);
  add('aTan', g.tan, 4, true);
  add('aOut', g.out, 4, true);
  add('aInfo', g.info, 4, true);
  add('aSide', g.side, 2, false);
  add('aSmile', g.smile, 4, true);
  geo.setIndex(new THREE.BufferAttribute(g.index, 1));
  return geo;
}

const mulberry = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Quiff: each stored guide becomes a clump of strands that converge at the tip. */
function buildQuiff(pack, perClump) {
  const { K, M, lo, sc } = pack.head;
  const q = pack.get('guide.p');
  const rand = mulberry(11);
  const g = strandGeometry(M * perClump, K - 1);
  const guide = new Float32Array(K * 3);
  const pts = new Float32Array(K * 3);
  const centre = [0, 8.05, 0.42];
  for (let m = 0; m < M; m++) {
    for (let j = 0; j < K; j++) for (let k = 0; k < 3; k++) guide[j * 3 + k] = q[(m * K + j) * 3 + k] * sc + lo[k];
    const clumpTone = rand();
    for (let c = 0; c < perClump; c++) {
      const r = Math.sqrt((c + rand()) / perClump);
      const th = rand() * Math.PI * 2;
      const ox = Math.cos(th) * r, oy = Math.sin(th) * r;
      const len = 0.8 + 0.2 * rand();
      const fz = (rand() - 0.5) * 0.05, fp = rand() * 6.28;
      let nx = 0, ny = 1, nz = 0;
      const root = [guide[0], guide[1], guide[2]];
      for (let j = 0; j < K; j++) {
        const f = (j / (K - 1)) * len * (K - 1);
        const a = Math.min(K - 2, Math.floor(f)), u = f - a;
        const px = guide[a * 3] * (1 - u) + guide[a * 3 + 3] * u;
        const py = guide[a * 3 + 1] * (1 - u) + guide[a * 3 + 4] * u;
        const pz = guide[a * 3 + 2] * (1 - u) + guide[a * 3 + 5] * u;
        let tx = guide[a * 3 + 3] - guide[a * 3], ty = guide[a * 3 + 4] - guide[a * 3 + 1], tz = guide[a * 3 + 5] - guide[a * 3 + 2];
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        // frame: n = outward from skull, orthogonal to t; b = t x n
        nx = px - centre[0]; ny = py - centre[1]; nz = pz - centre[2];
        const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
        const t = j / (K - 1);
        const rad = 0.056 * (1 - 0.78 * t * t) * (0.75 + 0.45 * Math.sin(Math.min(1, t * 1.6) * Math.PI));
        const wob = fz * t * Math.sin(5 * t + fp);
        const A = ox * rad + wob, B = oy * rad * 0.62 + wob * 0.6;
        pts[j * 3] = px + bx * A + nx * B;
        pts[j * 3 + 1] = py + by * A + ny * B;
        pts[j * 3 + 2] = pz + bz * A + nz * B;
      }
      const ol = Math.hypot(root[0], root[1] - centre[1], root[2] - centre[2]);
      const normal = [root[0] / ol, (root[1] - centre[1]) / ol, (root[2] - centre[2]) / ol];
      const outer = 0.5 + 0.5 * oy; // strands on top of the clump catch more light
      const edge = 1 - 0.55 * Math.abs(ox) * Math.abs(ox);
      const ao = (t) => Math.min(1, (0.16 + 0.84 * Math.min(1, t * 2.1)) * (0.42 + 0.58 * outer) * edge);
      pushStrand(g, pts, K, normal, ao, clumpTone * 0.6 + rand() * 0.4, 0.62, 0, [0, 0, 0], 0);
    }
  }
  return finishStrands(g);
}

/** Fade, beard and brows: short quadratic curves. */
function buildShort(pack, fraction) {
  const { lo, sc } = pack.head;
  const p0 = pack.get('short.p0'), d1 = pack.get('short.d1'), d2 = pack.get('short.d2');
  const s = pack.get('short.s'), b = pack.get('short.b');
  const total = p0.length / 3;
  const n = Math.floor(total * fraction);
  const rand = mulberry(5);
  const segs = 4;
  const g = strandGeometry(n, segs);
  const pts = new Float32Array((segs + 1) * 3);
  const k = 0.2 / 32767;
  for (let i = 0; i < n; i++) {
    const kind = s[i * 4 + 3];
    const root = [0, 1, 2].map((a) => p0[i * 3 + a] * sc + lo[a]);
    for (let j = 0; j <= segs; j++) {
      const t = j / segs, w1 = 2 * t * (1 - t), w2 = t * t;
      for (let a = 0; a < 3; a++) pts[j * 3 + a] = root[a] + (d1[i * 3 + a] * w1 + d2[i * 3 + a] * w2) * k;
    }
    let nx = root[0], ny = (root[1] - 7.75) * 0.7, nz = root[2] - 0.5;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const top = 0.55 + 0.45 * rand();
    pushStrand(g, pts, segs + 1, [nx, ny, nz], (t) => (0.35 + 0.65 * t) * top, rand(), kind === 0 ? 0.32 : kind === 1 ? 0.3 : 0.27, kind,
      [s[i * 4], s[i * 4 + 1], s[i * 4 + 2]], b[i]);
  }
  return finishStrands(g);
}

const STRAND_VERTEX = /* glsl */ `
  ${RIG}
  attribute vec4 aTan; attribute vec4 aOut; attribute vec4 aInfo; attribute vec2 aSide; attribute vec4 aSmile;
  uniform float uPx; uniform float uWidth; uniform vec3 uLag; uniform float uMorphScale; uniform float uTime;
  varying vec3 vT; varying vec3 vN; varying vec3 vV; varying vec3 vInfo; varying float vKind;
  #include <common>
  void main() {
    float t = aInfo.x;
    vec3 p = position + (aSmile.xyz * uMorph.x + vec3(0., aSmile.w * uMorph.y, 0.)) * uMorphScale;
    mat3 r = rigMatrix(rigWeight(position));
    p = rigPos(p, r);
    if (aSide.y < 0.5) {
      // tips trail the head and settle, with a trace of air movement
      p += (uLag + 0.0035 * vec3(sin(uTime * 0.9 + position.x * 5.0), 0.0, cos(uTime * 0.7 + position.y * 4.0))) * t * t;
    }
    vec3 T = normalize(r * aTan.xyz);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 tv = normalize((modelViewMatrix * vec4(T, 0.0)).xyz);
    #ifdef SHADOW
      vec3 vd = vec3(0., 0., 1.);
    #else
      vec3 vd = normalize(-mv.xyz);
    #endif
    vec3 across = normalize(cross(tv, vd) + vec3(1e-5, 0., 0.));
    float w = uWidth * aInfo.w * (1.0 - 0.88 * t * t * t);
    w = max(w, uPx * -mv.z * mix(0.55, 0.3, t));
    mv.xyz += across * aSide.x * w;
    vT = tv; vN = normalize((modelViewMatrix * vec4(r * aOut.xyz, 0.0)).xyz + across * aSide.x * 0.35);
    vV = vd; vInfo = aInfo.xyz; vKind = aSide.y;
    gl_Position = projectionMatrix * mv;
  }
`;

const STRAND_FRAGMENT = /* glsl */ `
  uniform vec3 uLDir[4]; uniform vec3 uLCol[4]; uniform vec3 uAmbient;
  varying vec3 vT; varying vec3 vN; varying vec3 vV; varying vec3 vInfo; varying float vKind;
  #include <common>
  float lobe(vec3 t, vec3 h, float e) { float d = dot(t, h); return pow(max(0.0, 1.0 - d * d), e); }
  void main() {
    vec3 T = normalize(vT), N = normalize(vN), V = normalize(vV);
    float ao = vInfo.y, rnd = vInfo.z;
    vec3 base = mix(vec3(0.0042, 0.0030, 0.0026), vec3(0.0135, 0.0082, 0.0060), rnd * (0.4 + 0.6 * vInfo.x));
    vec3 tint = vec3(0.21, 0.125, 0.085);
    float gloss = vKind < 0.5 ? 1.0 : 0.42;
    vec3 col = base * uAmbient * (0.35 + 0.65 * ao) * 2.2;
    vec3 T1 = normalize(T - N * (0.10 + 0.10 * (rnd - 0.5)));
    vec3 T2 = normalize(T + N * (0.16 + 0.16 * (rnd - 0.5)));
    for (int i = 0; i < 4; i++) {
      vec3 L = uLDir[i];
      vec3 H = normalize(L + V);
      float nl = dot(N, L);
      float wrap = clamp((nl + 0.45) / 1.45, 0.0, 1.0);
      float s = sqrt(max(0.0, 1.0 - pow(dot(T, L), 2.0)));
      vec3 c = base * wrap * s * 1.5;
      c += (vec3(0.05, 0.048, 0.047) * lobe(T1, H, 90.0) + tint * 0.11 * lobe(T2, H, 22.0)) * wrap * wrap * gloss * (0.6 + 0.8 * rnd);
      // light wrapping through the silhouette
      c += tint * 0.10 * pow(1.0 - abs(dot(N, V)), 3.0) * clamp(nl + 0.25, 0.0, 1.0) * gloss;
      col += c * uLCol[i] * mix(0.12, 1.0, ao);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ------------------------------------------------------------------ */
/* Studio                                                              */
/* ------------------------------------------------------------------ */

function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020203);
  const card = (w, h, color, power, pos) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  card(3.2, 4.2, 0xfff1e2, 9, [-5, 4.2, 5]);      // key softbox
  card(0.7, 6.5, 0xcfe0ff, 10, [6.5, 1.5, 1.6]);  // right strip
  card(0.5, 6, 0xffe0c8, 5, [-7, 0.5, -2]);       // left strip
  card(5, 0.9, 0xffffff, 3.2, [0, 7, -1]);        // overhead
  card(9, 5, 0x39415a, 0.5, [0, -2, 9]);          // soft front bounce
  card(2.6, 1.7, 0xf2f6ff, 3.4, [-2.7, 3.3, 7.4]); // window seen in the lenses
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.012).texture;
  pmrem.dispose();
  return tex;
}

/* ------------------------------------------------------------------ */
/* Character                                                           */
/* ------------------------------------------------------------------ */

/** CPU-emulated WebGL would freeze the page, so detect it before loading anything heavy. */
function softwareRendered() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

class Spring {
  constructor(value = 0, stiffness = 60, damping = 14) {
    this.x = value; this.v = 0; this.target = value; this.k = stiffness; this.c = damping;
  }
  step(dt) {
    this.v += ((this.target - this.x) * this.k - this.v * this.c) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export class Character {
  static async create(canvas, url = 'assets/character.bin') {
    const c = new Character(canvas);
    const pack = await fetchPack(url);
    c.build(pack);
    return c;
  }

  constructor(canvas) {
    if (softwareRendered()) throw new Error('No GPU acceleration');
    this.canvas = canvas;
    this.lite = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.environment = studioEnvironment(renderer);
    this.scene.environmentIntensity = 0.55;
    this.camera = new THREE.PerspectiveCamera(20, 1, 1, 40);
    this.quality = 1;
    this.layout = { x: 0.5, y: 0.5, height: 3.6 };

    this.yaw = new Spring(0, 42, 11.5);
    this.pitch = new Spring(0, 42, 11.5);
    this.body = new Spring(0, 14, 7);
    this.smile = new Spring(0, 70, 13);
    this.brow = new Spring(0, 110, 15);
    this.lagX = new Spring(0, 90, 9);
    this.lagY = new Spring(0, 90, 9);
    this.pointer = { x: 0, y: 0, last: -1e9 };
    this.accent = new THREE.Color(0x4f7dff);
    this.accentTarget = this.accent.clone();
    this.time = 0;
    this.running = false;

    this.uniforms = {
      uRot: { value: new THREE.Vector3() },
      uMorph: { value: new THREE.Vector2() },
      uBreath: { value: 0 },
    };
  }

  build(pack) {
    const { renderer, scene, uniforms: U } = this;
    const root = (this.root = new THREE.Group());
    scene.add(root);

    /* lights */
    const key = (this.key = new THREE.DirectionalLight(0xffeedd, 3.1));
    key.position.set(-3.4, 11.6, 6.2);
    key.target.position.set(0, 7.5, 0.6);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(this.lite ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 1, far: 14 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 4.5;
    const rim = (this.rim = new THREE.DirectionalLight(this.accent, 5.2));
    rim.position.set(4.6, 8.6, -2.4); rim.target.position.set(0, 7.6, 0.4);
    const rimL = (this.rimL = new THREE.DirectionalLight(0xffb489, 2.0));
    rimL.position.set(-4.6, 8.4, -3.2); rimL.target.position.set(0, 7.6, 0.4);
    const fill = (this.fill = new THREE.DirectionalLight(0xaec4ff, 0.42));
    fill.position.set(3.2, 7.2, 7); fill.target.position.set(0, 7.6, 0.4);
    this.lights = [key, rim, rimL, fill];
    this.lights.forEach((l) => scene.add(l, l.target));

    /* meshes */
    const mesh = (name, material, mode, extra) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pack.positions(`${name}.p`), 3));
      geo.setIndex(new THREE.BufferAttribute(pack.indices(`${name}.i`), 1));
      if (pack.head.a[`${name}.n`]) geo.setAttribute('normal', new THREE.BufferAttribute(pack.get(`${name}.n`), 3, true));
      else geo.computeVertexNormals();
      if (extra) extra(geo);
      else geo.setAttribute('aAO', new THREE.BufferAttribute(pack.get(`${name}.a`), 1, true));
      const m = new THREE.Mesh(geo, material);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.customDepthMaterial = rigged(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), U, { mode });
      root.add(m);
      return m;
    };

    const phys = (name, props, mode, fragment = plainFragment) => {
      const mat = new THREE.MeshPhysicalMaterial(props);
      mat.name = name;
      return rigged(mat, U, { mode, fragment });
    };

    const ms = pack.head.ms;
    mesh('head', phys('skin', {
      vertexColors: true, roughness: 0.47, specularIntensity: 0.55, sheen: 0.25, sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xffc9a8),
    }, 'skin', skinFragment), 'skin', (geo) => {
      const c = pack.get('head.c');
      const n = c.length / 4;
      const col = new Float32Array(n * 3), ao = new Uint8Array(n), sm = new Float32Array(n * 3), br = new Float32Array(n * 3);
      const s = pack.get('head.s'), b = pack.get('head.b');
      const lin = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) {
          col[i * 3 + k] = lin[c[i * 4 + k]];
          sm[i * 3 + k] = (s[i * 4 + k] / 127) * ms;
          br[i * 3 + k] = (b[i * 4 + k] / 127) * ms;
        }
        ao[i] = c[i * 4 + 3];
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1, true));
      geo.setAttribute('aSmile', new THREE.BufferAttribute(sm, 3));
      geo.setAttribute('aBrow', new THREE.BufferAttribute(br, 3));
    });

    const cloth = { color: 0x1f1f24, roughness: 0.92, sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x3a3d4a), side: THREE.DoubleSide };
    mesh('cloth', phys('cloth', cloth, 'body', clothFragment(false)), 'body');
    mesh('collar', phys('collar', { ...cloth, color: 0x1a1a1f }, 'body', clothFragment(true)), 'body');
    mesh('frame', phys('frame', { color: 0x08080a, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5 }, 'rigid'), 'rigid');
    mesh('lens', phys('lens', {
      color: 0x0a1550, roughness: 0.035, metalness: 0.55, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.02,
      envMapIntensity: 2.2, iridescence: 0.35, iridescenceIOR: 1.6, side: THREE.DoubleSide,
    }, 'rigid', lensFragment), 'rigid');
    mesh('rivet', phys('rivet', { color: 0xdddde2, roughness: 0.18, metalness: 1, envMapIntensity: 2 }, 'rigid'), 'rigid');

    /* strands */
    this.hairUniforms = {
      ...U,
      uPx: { value: 0.001 }, uWidth: { value: 0.0088 }, uLag: { value: new THREE.Vector3() }, uTime: { value: 0 },
      uMorphScale: { value: ms },
      uLDir: { value: this.lights.map(() => new THREE.Vector3()) },
      uLCol: { value: this.lights.map(() => new THREE.Color()) },
      uAmbient: { value: new THREE.Color(0.5, 0.53, 0.62) },
    };
    const hair = new THREE.ShaderMaterial({ vertexShader: STRAND_VERTEX, fragmentShader: STRAND_FRAGMENT, uniforms: this.hairUniforms, side: THREE.DoubleSide });
    const hairDepth = new THREE.ShaderMaterial({
      defines: { SHADOW: 1 }, vertexShader: STRAND_VERTEX, uniforms: { ...this.hairUniforms, uPx: { value: 0 }, uWidth: { value: 0.026 } }, side: THREE.DoubleSide,
      fragmentShader: '#include <common>\n#include <packing>\nvoid main(){ gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }',
    });
    const strands = (geo) => {
      const m = new THREE.Mesh(geo, hair);
      m.frustumCulled = false;
      root.add(m);
      return m;
    };
    strands(buildQuiff(pack, this.lite ? 24 : 40));
    strands(buildShort(pack, this.lite ? 0.7 : 1));
    // a sparse, thicker copy of the quiff is enough to cast its shadow
    const caster = strands(buildQuiff(pack, 6));
    caster.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    caster.castShadow = true;
    caster.customDepthMaterial = hairDepth;

    this.resize();
    renderer.compile(scene, this.camera);
  }

  /** x,y: where the face sits in the canvas (0..1). height: world units visible top to bottom. */
  setLayout(layout) { Object.assign(this.layout, layout); this.resize(); }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    const dpr = Math.min(devicePixelRatio || 1, this.lite ? 1.75 : 2) * this.quality;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const cam = this.camera;
    const dist = this.layout.height / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const face = new THREE.Vector3(0, 7.85, 0.55);
    cam.aspect = w / h;
    cam.position.set(0, face.y - 0.12, face.z + dist);
    cam.lookAt(face);
    cam.far = dist + 12; cam.near = Math.max(0.5, dist - 6);
    cam.setViewOffset(w, h, (0.5 - this.layout.x) * w, (0.5 - this.layout.y) * h, w, h);
    if (this.hairUniforms) this.hairUniforms.uPx.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / (h * dpr);
  }

  /** Client-space point to look at. */
  lookAt(clientX, clientY) {
    this.pointer.x = clientX; this.pointer.y = clientY; this.pointer.last = this.time;
  }

  setSmile(v) { this.smile.target = v; }
  setBrow(v) { this.brow.target = v; }
  setAccent(hex) { this.accentTarget.set(hex); }

  update(dt) {
    this.time += dt;
    const t = this.time;
    const r = this.canvas.getBoundingClientRect();
    const idle = t - this.pointer.last > 4 ? Math.min(1, (t - this.pointer.last - 4) / 1.5) : 0;
    const reach = Math.max(420, r.width * 0.55);
    let tx = Math.atan((this.pointer.x - (r.left + r.width * this.layout.x)) / reach) * 0.92;
    let ty = Math.atan((this.pointer.y - (r.top + r.height * this.layout.y)) / (r.height * 0.75)) * 0.55;
    if (this.pointer.last < 0) { tx = 0; ty = 0; }
    // left alone, the character glances around on its own
    const gx = Math.sin(t * 0.37) * 0.3 + Math.sin(t * 0.83 + 1.3) * 0.12, gy = Math.sin(t * 0.51 + 0.7) * 0.07;
    const e = idle * idle * (3 - 2 * idle);
    this.yaw.target = THREE.MathUtils.clamp(tx * (1 - e) + gx * e, -0.68, 0.68);
    this.pitch.target = THREE.MathUtils.clamp(ty * (1 - e) + gy * e, -0.27, 0.3);
    if (this.still) { this.yaw.target *= 0.4; this.pitch.target *= 0.4; }
    this.body.target = this.yaw.target;

    // fixed sub-steps keep the springs identical at 60, 120 or 30 fps
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.yaw.step(h); this.pitch.step(h); this.body.step(h); this.smile.step(h); this.brow.step(h);
      this.lagX.target = -this.yaw.v * 0.022; this.lagY.target = this.pitch.v * 0.018;
      this.lagX.step(h); this.lagY.step(h);
    }
    const breath = Math.sin(t * 1.45);
    const U = this.uniforms;
    const by = this.body.x * 0.2;
    U.uRot.value.set(this.yaw.x - by + Math.sin(t * 0.6) * 0.008, this.pitch.x + breath * 0.006, -this.yaw.x * 0.1 + Math.sin(t * 0.43) * 0.008);
    U.uMorph.value.set(this.smile.x, this.brow.x);
    U.uBreath.value = this.still ? 0 : breath;
    this.root.rotation.y = by;

    const a = Math.atan2(0, 1) + this.yaw.x;
    const H = this.hairUniforms;
    H.uTime.value = this.still ? 0 : t;
    H.uLag.value.set(Math.cos(a) * this.lagX.x, this.lagY.x, -Math.sin(a) * this.lagX.x);

    this.accent.lerp(this.accentTarget, 1 - Math.exp(-dt * 4));
    this.rim.color.copy(this.accent);
    const view = this.camera.matrixWorldInverse;
    this.camera.updateMatrixWorld();
    this.lights.forEach((l, i) => {
      H.uLDir.value[i].subVectors(l.position, l.target.position).normalize().transformDirection(view);
      H.uLCol.value[i].copy(l.color).multiplyScalar(l.intensity);
    });
  }

  render() { this.renderer.render(this.scene, this.camera); }

  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const frame = (now) => {
      if (!this.running) return;
      const raw = (now - last) / 1000;
      const dt = Math.min(0.05, raw);
      last = now;
      this.update(dt);
      this.render();
      this.adapt(raw);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  stop() { this.running = false; }

  /** Trade resolution for smoothness below ~50fps; give up below ~10. */
  adapt(raw) {
    if (raw > 1) return; // tab was in the background
    this.frames = (this.frames || 0) + 1;
    this.spent = (this.spent || 0) + raw;
    if (this.frames < 60 && this.spent < 3) return;
    const mean = this.spent / this.frames;
    this.frames = this.spent = 0;
    if (mean > 0.021 && mean < 0.25 && this.quality > 0.55) {
      this.quality *= mean > 0.04 ? 0.6 : 0.82;
      this.resize();
    } else if (mean > 0.1) {
      this.stop();
      this.onTooSlow?.();
    }
  }
}
