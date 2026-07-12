import * as THREE from 'three';

/*
 * The portrait: poza.png resampled into ~20k ink dots.
 * Dark pixels become raised ink (bigger dots, closer to camera),
 * a soft mask isolates the subject from the park background.
 * Physics: spring-to-home + cursor repulsion + damping, on the CPU.
 */

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aShade;
  attribute float aAccent;
  uniform float uScale;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vAccent;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
    vAlpha = aShade * uOpacity;
    vAccent = aAccent;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uAccent;
  varying float vAlpha;
  varying float vAccent;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.36, d) * vAlpha;
    if (a < 0.01) discard;
    vec3 col = mix(uInk, uAccent, vAccent);
    gl_FragColor = vec4(col, a);
  }
`;

export class Portrait {
  constructor(scene, { count, image }) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.scatter = 0;      // 0 = assembled, 1 = dispersed (driven by scroll)
    this.revealed = false; // physics idles until the loader lifts
    this.time = 0;

    this.#build(image, count);
  }

  #build(image, targetCount) {
    // sample the photo at low resolution
    const iw = image.naturalWidth, ih = image.naturalHeight;
    const sw = 190, sh = Math.round(190 * (ih / iw));
    const cv = document.createElement('canvas');
    cv.width = sw; cv.height = sh;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, sw, sh);
    const px = ctx.getImageData(0, 0, sw, sh).data;

    // collect candidate dots: darkness * subject mask
    const cand = [];
    for (let y = 0; y < sh; y++) {
      const v = y / sh;
      for (let x = 0; x < sw; x++) {
        const u = x / sw;
        const i = (y * sw + x) * 4;
        const lum = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
        // subject sits centred; fade the park out at the edges
        const mx = smooth(0.14, 0.30, u) * (1 - smooth(0.70, 0.86, u));
        const my = smooth(0.02, 0.10, v) * (1 - smooth(0.965, 1.0, v));
        const ink = Math.pow(1 - lum, 1.6) * mx * my;
        if (ink > 0.075) cand.push({ u, v, ink });
      }
    }

    // thin down to target count, keeping the darkest dots preferentially
    const keepP = Math.min(1, targetCount / cand.length);
    const kept = cand.filter(c => Math.random() < keepP * (0.35 + c.ink));
    const n = this.count = kept.length;

    const HEIGHT = 5.0;                       // world units tall
    const W = HEIGHT * (sw / sh);
    const home = new Float32Array(n * 3);
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    const scat = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const shade = new Float32Array(n);
    const accent = new Float32Array(n);

    for (let k = 0; k < n; k++) {
      const c = kept[k];
      const j = k * 3;
      home[j]     = (c.u - 0.5) * W + (Math.random() - 0.5) * 0.012;
      home[j + 1] = (0.5 - c.v) * HEIGHT + (Math.random() - 0.5) * 0.012;
      home[j + 2] = c.ink * 0.55 + (Math.random() - 0.5) * 0.05; // darkness = relief

      // start scattered wide — the spring assembles the face on reveal
      pos[j]     = home[j] + (Math.random() - 0.5) * 14;
      pos[j + 1] = home[j + 1] + (Math.random() - 0.5) * 14;
      pos[j + 2] = home[j + 2] + Math.random() * 9;

      // per-dot scatter direction for the scroll-out
      const a = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 1.6;
      scat[j] = Math.cos(a) * r;
      scat[j + 1] = Math.sin(a) * r * 0.7;
      scat[j + 2] = 2.5 + Math.random() * 5.5;

      size[k] = (0.55 + c.ink * 1.35) * (0.8 + Math.random() * 0.4);
      shade[k] = Math.min(1, 0.35 + c.ink * 1.1);
      accent[k] = Math.random() < 0.016 ? 1 : 0; // a few redline-orange dots
    }

    this.home = home; this.pos = pos; this.vel = vel; this.scat = scat;

    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
    geo.setAttribute('aAccent', new THREE.BufferAttribute(accent, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);

    this.uniforms = {
      uScale: { value: 400 },
      uOpacity: { value: 0 },
      uInk: { value: new THREE.Color('#1c1a16') },
      uAccent: { value: new THREE.Color('#e8490f') },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
    });

    this.points = new THREE.Points(geo, mat);
    this.group.add(this.points);
  }

  setViewport(worldW, worldH, pxHeight, isMobile) {
    // sit the face right-of-centre on desktop, centred and smaller on mobile
    const s = isMobile ? 0.62 : 1;
    this.group.scale.setScalar(s);
    this.group.position.x = isMobile ? 0 : worldW * 0.21;
    this.group.position.y = isMobile ? worldH * 0.1 : -0.1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.uniforms.uScale.value = pxHeight * dpr * 0.038 * s;
  }

  reveal() { this.revealed = true; }

  /** pointer: world-space cursor on the portrait plane, or null */
  update(dt, pointer, reduced) {
    this.time += dt;
    if (!this.revealed) return;

    const fade = 1 - smooth(0.55, 0.95, this.scatter);
    this.fadeIn = Math.min(1, (this.fadeIn || 0) + dt * 1.2);
    this.uniforms.uOpacity.value = this.fadeIn * fade;
    this.points.visible = fade > 0.005;
    if (!this.points.visible) return;

    if (reduced) {
      // no simulation: park everything at home, still honour the scroll fade
      if (!this.parked) {
        this.pos.set(this.home);
        this.posAttr.needsUpdate = true;
        this.parked = true;
      }
      this.fadeIn = 1;
      return;
    }

    const { home, pos, vel, scat } = this;
    const n = this.count;
    const t = this.time;
    const sc = this.scatter;
    const damp = Math.exp(-7.5 * dt);
    const k = 26 * dt;

    let px = 0, py = 0, hasP = false, R = 1.05, R2 = R * R;
    if (pointer) {
      // pointer comes in world space; convert to group-local
      px = (pointer.x - this.group.position.x) / this.group.scale.x;
      py = (pointer.y - this.group.position.y) / this.group.scale.y;
      hasP = true;
    }

    for (let i = 0; i < n; i++) {
      const j = i * 3;
      // breathing target + scroll scatter
      const wob = 0.018;
      const tx = home[j] + Math.sin(t * 0.9 + home[j + 1] * 2.1) * wob + scat[j] * sc * 4.5;
      const ty = home[j + 1] + Math.cos(t * 1.1 + home[j] * 1.7) * wob + scat[j + 1] * sc * 4.5;
      const tz = home[j + 2] + scat[j + 2] * sc * 2.2;

      vel[j]     += (tx - pos[j]) * k;
      vel[j + 1] += (ty - pos[j + 1]) * k;
      vel[j + 2] += (tz - pos[j + 2]) * k;

      if (hasP) {
        const dx = pos[j] - px, dy = pos[j + 1] - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const f = ((R - d) / R) * 14 * dt / d;
          vel[j] += dx * f;
          vel[j + 1] += dy * f;
          vel[j + 2] += (R - d) * 4 * dt;
        }
      }

      vel[j] *= damp; vel[j + 1] *= damp; vel[j + 2] *= damp;
      pos[j] += vel[j] * dt * 6;
      pos[j + 1] += vel[j + 1] * dt * 6;
      pos[j + 2] += vel[j + 2] * dt * 6;
    }
    this.posAttr.needsUpdate = true;
  }
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
