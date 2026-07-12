import * as THREE from 'three';
import { Portrait } from './portrait.js';
import { Structure } from './structure.js';

/*
 * One persistent WebGL layer behind the whole document.
 * The hero portrait and the night-shift structure live in the same
 * scene; scroll (via main.js) tells each one how present to be.
 */

export class Experience {
  constructor(canvas, image, { reduced }) {
    this.reduced = reduced;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    this.camera.position.set(0, 0, 10);

    this.pointerNdc = new THREE.Vector2(0, 0);
    this.pointerWorld = new THREE.Vector3();
    this.hasPointer = false;
    this.parallax = new THREE.Vector2(0, 0);

    const isMobile = matchMedia('(max-width: 900px)').matches;
    const count = isMobile ? 9000 : 20000;
    this.portrait = new Portrait(this.scene, { count, image });
    this.structure = new Structure(this.scene);

    this.resize();
    addEventListener('resize', () => this.resize());

    addEventListener('pointermove', (e) => {
      this.pointerNdc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      this.hasPointer = true;
    }, { passive: true });
    addEventListener('pointerleave', () => { this.hasPointer = false; });

    this._last = performance.now();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(dpr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    // world size of the z=0 plane
    this.worldH = 2 * this.camera.position.z * Math.tan((this.camera.fov * Math.PI) / 360);
    this.worldW = this.worldH * this.camera.aspect;

    const isMobile = w <= 900;
    this.portrait.setViewport(this.worldW, this.worldH, h, isMobile);
    this.structure.setViewport(this.worldW, this.worldH, isMobile);
  }

  tick() {
    const now = performance.now();
    const dt = Math.min((now - this._last) / 1000, 0.05);
    this._last = now;

    // pointer on the z=0 plane (camera looks straight down -z)
    let pointer = null;
    if (this.hasPointer) {
      this.pointerWorld.set(
        this.pointerNdc.x * this.worldW / 2,
        this.pointerNdc.y * this.worldH / 2,
        0
      );
      pointer = this.pointerWorld;
    }

    // soft camera parallax — the drafting table tilts toward the hand
    if (!this.reduced) {
      const tx = this.pointerNdc.x * 0.22, ty = this.pointerNdc.y * 0.14;
      this.parallax.x += (tx - this.parallax.x) * Math.min(1, dt * 3);
      this.parallax.y += (ty - this.parallax.y) * Math.min(1, dt * 3);
      this.camera.position.x = this.parallax.x;
      this.camera.position.y = this.parallax.y;
      this.camera.lookAt(0, 0, 0);
    }

    this.portrait.update(dt, pointer, this.reduced);
    this.structure.update(dt, this.hasPointer ? this.pointerNdc.x : null);

    this.renderer.render(this.scene, this.camera);
  }
}
