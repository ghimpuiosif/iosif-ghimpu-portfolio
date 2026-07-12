import * as THREE from 'three';

/*
 * A procedural construction site drawn as ink lines:
 * site grid → tower (bottom-up, with scaffold diagonals) → crane.
 * Scroll progress advances geometry.drawRange, so the drawing
 * literally plots itself while you read the case study.
 */

export class Structure {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.progress = 0;
    this.time = 0;

    const segs = []; // { a:[x,y,z], b:[x,y,z], phase }

    const seg = (ax, ay, az, bx, by, bz, phase) =>
      segs.push({ a: [ax, ay, az], b: [bx, by, bz], phase });

    const box = (cx, cy, cz, w, h, d, phase) => {
      const x0 = cx - w / 2, x1 = cx + w / 2;
      const y0 = cy, y1 = cy + h;
      const z0 = cz - d / 2, z1 = cz + d / 2;
      // verticals
      seg(x0, y0, z0, x0, y1, z0, phase); seg(x1, y0, z0, x1, y1, z0, phase);
      seg(x0, y0, z1, x0, y1, z1, phase); seg(x1, y0, z1, x1, y1, z1, phase);
      // bottom ring
      seg(x0, y0, z0, x1, y0, z0, phase); seg(x1, y0, z0, x1, y0, z1, phase);
      seg(x1, y0, z1, x0, y0, z1, phase); seg(x0, y0, z1, x0, y0, z0, phase);
      // top ring
      seg(x0, y1, z0, x1, y1, z0, phase); seg(x1, y1, z0, x1, y1, z1, phase);
      seg(x1, y1, z1, x0, y1, z1, phase); seg(x0, y1, z1, x0, y1, z0, phase);
    };

    // ── phase 0: site grid ──
    const G = 5.6, N = 7;
    for (let i = 0; i <= N; i++) {
      const p = -G / 2 + (G / N) * i;
      seg(-G / 2, 0, p, G / 2, 0, p, 0);
      seg(p, 0, -G / 2, p, 0, G / 2, 0);
    }
    // site boundary markers
    seg(-G / 2, 0, -G / 2, -G / 2, 0.3, -G / 2, 0);
    seg(G / 2, 0, -G / 2, G / 2, 0.3, -G / 2, 0);
    seg(-G / 2, 0, G / 2, -G / 2, 0.3, G / 2, 0);
    seg(G / 2, 0, G / 2, G / 2, 0.3, G / 2, 0);

    // ── phase 1: the tower, floor by floor ──
    const FLOORS = 8, FH = 0.52;
    for (let f = 0; f < FLOORS; f++) {
      const y = f * FH;
      let w = 2.3, d = 1.55, cx = -0.5;
      if (f >= 5) { w = 1.7; d = 1.3; cx = -0.65; }  // setback
      if (f >= 7) { w = 1.15; d = 1.05; cx = -0.75; } // second setback
      box(cx, y, 0, w, FH, d, 1 + f * 0.1);
      // scaffold diagonals on the front face
      const x0 = cx - w / 2, x1 = cx + w / 2, zf = d / 2;
      seg(x0, y, zf, x1, y + FH, zf, 1 + f * 0.1);
      seg(x1, y, zf, x0, y + FH, zf, 1 + f * 0.1);
    }
    // roof antenna
    const topY = FLOORS * FH;
    seg(-0.75, topY, 0, -0.75, topY + 0.7, 0, 2.0);
    seg(-0.85, topY + 0.45, 0, -0.65, topY + 0.45, 0, 2.0);

    // ── phase 3: tower crane, drawn last ──
    const MX = 1.75, MZ = -0.4, MH = 5.2;
    const m = 0.14;
    // lattice mast
    for (let s = 0; s < 10; s++) {
      const y0 = s * (MH / 10), y1 = (s + 1) * (MH / 10);
      seg(MX - m, y0, MZ - m, MX - m, y1, MZ - m, 3 + s * 0.05);
      seg(MX + m, y0, MZ - m, MX + m, y1, MZ - m, 3 + s * 0.05);
      seg(MX - m, y0, MZ + m, MX - m, y1, MZ + m, 3 + s * 0.05);
      seg(MX + m, y0, MZ + m, MX + m, y1, MZ + m, 3 + s * 0.05);
      // X bracing, front face
      seg(MX - m, y0, MZ + m, MX + m, y1, MZ + m, 3 + s * 0.05);
      seg(MX + m, y0, MZ + m, MX - m, y1, MZ + m, 3 + s * 0.05);
    }
    // jib + counter-jib
    const JY = MH;
    seg(MX, JY, MZ, MX - 3.4, JY, MZ, 3.6);
    seg(MX, JY, MZ, MX + 1.3, JY, MZ, 3.6);
    // apex + tie lines
    seg(MX, JY, MZ, MX, JY + 0.55, MZ, 3.65);
    seg(MX, JY + 0.55, MZ, MX - 3.4, JY, MZ, 3.7);
    seg(MX, JY + 0.55, MZ, MX + 1.3, JY, MZ, 3.7);
    // hook cable + hook, over the tower
    this.cableIdx = segs.length;
    seg(MX - 2.6, JY, MZ, MX - 2.6, JY - 1.6, MZ, 3.8);
    seg(MX - 2.7, JY - 1.6, MZ, MX - 2.5, JY - 1.6, MZ, 3.85);
    // counterweight
    box(MX + 1.1, JY - 0.35, MZ, 0.4, 0.35, 0.3, 3.9);

    // ── sort by phase then height: ground, tower rises, crane last ──
    segs.sort((p, q) => (p.phase - q.phase) || (Math.min(p.a[1], p.b[1]) - Math.min(q.a[1], q.b[1])));

    this.totalVerts = segs.length * 2;
    const arr = new Float32Array(this.totalVerts * 3);
    segs.forEach((s, i) => {
      arr.set(s.a, i * 6);
      arr.set(s.b, i * 6 + 3);
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.setDrawRange(0, 0);
    this.geo = geo;

    this.mat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#bfe3ff'),
      transparent: true,
      opacity: 0,
    });

    const lines = new THREE.LineSegments(geo, this.mat);
    this.group.add(lines);

    // a faint duplicate, additive, for a phosphor-plot glow
    this.glowMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#3a76c9'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.LineSegments(geo, this.glowMat);
    glow.scale.setScalar(1.002);
    this.group.add(glow);

    this.baseRot = -0.62;
  }

  setViewport(worldW, worldH, isMobile) {
    const s = isMobile ? 0.5 : 0.78;
    this.group.scale.setScalar(s);
    this.group.position.set(isMobile ? 0 : worldW * 0.22, isMobile ? -worldH * 0.34 : -worldH * 0.36, 0);
  }

  /** p: 0..1 build progress · vis: 0..1 opacity */
  set(p, vis) {
    this.progress = p;
    const eased = p < 0 ? 0 : p > 1 ? 1 : p * p * (3 - 2 * p);
    let count = Math.floor(this.totalVerts * eased);
    count -= count % 2;
    this.geo.setDrawRange(0, count);
    this.mat.opacity = vis * 0.95;
    this.glowMat.opacity = vis * 0.5;
    this.group.visible = vis > 0.004;
  }

  update(dt, pointerNdcX) {
    if (!this.group.visible) return;
    this.time += dt;
    const sway = pointerNdcX == null ? 0 : pointerNdcX * 0.14;
    this.group.rotation.y = this.baseRot + this.progress * 0.55 + Math.sin(this.time * 0.22) * 0.05 + sway;
  }
}
