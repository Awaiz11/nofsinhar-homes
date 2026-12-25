import * as T from 'three';
import { HOUSE, SOIL, BASE, SEA, SKY, TREE, BOAT } from './mapglsl';
import { newSky, setSky } from './light';
import { layers, pack, texture } from './load';
import type { View } from './stage';
import { maltaTime, sunAt, type Sun } from '@/lib/sun';

export type Look = { x: number; y: number; z: number; dist: number; az: number; pitch: number };
export type AreaKey = 'sliema' | 'stjulians' | 'valletta' | 'birgu' | 'mdina' | 'marsaxlokk' | 'mellieha' | 'victoria' | 'xlendi';
export type AreaInfo = { c: [number, number]; side: number };
const R = Math.PI / 180, HD = 2;
const wrap = (a: number) => ((a + 540) % 360) - 180;
type Model = { key: AreaKey; g: T.Group; c: [number, number]; side: number; up: number; used: number; dat: T.Texture; free: () => void };

export class MapView implements View {
  scene = new T.Scene(); camera = new T.PerspectiveCamera(32, 1, 10, 1e5);
  look: Look; private goal: Look; private fly: { a: Look; b: Look; t: number; d: number; S: number; r0: number; u1: number; path: (s: number) => [number, number] } | null = null; private vel = { x: 0, y: 0 };
  sun: Sun = { az: 180, el: 30 }; private want = { date: '2026-12-21', min: 720 }; private min = 720; sky = newSky(); private green = 1;
  private sh: T.WebGLRenderTarget; private shKey = ''; private casters: { m: T.Mesh; d: T.Material }[] = []; private shScene = new T.Scene();
  private models = new Map<AreaKey, Model>(); private wait = new Map<AreaKey, Promise<void>>(); active: Model | null = null; private wall?: T.Texture; private U: Record<string, T.IUniform>; private ready = false; private base?: T.Mesh; private blank = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  /** called after every picture, to put labels in place */
  onDraw: (() => void) | null = null; onArea: ((k: AreaKey | null) => void) | null = null; onSettle: (() => void) | null = null; hover = -1; home: { id: number; area: AreaKey; z0: number; z1: number; lit: number; x?: number; y?: number } | null = null; private homeK = 0;
  frameW = 2; frameH = 2; /** share of the picture hidden behind panels, in pixels */ pad = { l: 0, r: 0, t: 0, b: 0 }; focus = 1; private foc = 0; closeOnly = false; exMax = 2.3;

  constructor(public tier: 0 | 1 | 2, public areas: Record<AreaKey, AreaInfo>, public dir = '/map/', private touch: () => void = () => {}) {
    this.camera.up.set(0, 0, 1); this.look = { x: 1500, y: -500, z: 0, dist: 46000, az: 20, pitch: 38 }; this.goal = { ...this.look };
    const S = tier === 2 ? 3072 : 2048, dt = new T.DepthTexture(S, S, T.UnsignedIntType); dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter;
    this.sh = new T.WebGLRenderTarget(S, S, { depthTexture: dt, format: T.RedFormat, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    const k = this.sky; this.blank.needsUpdate = true;
    this.U = { uSun: { value: k.sun }, uSunC: { value: k.sunC }, uZen: { value: k.zen }, uHor: { value: k.hor }, uGlow: { value: k.glow }, uAmb: { value: k.amb }, uEye: { value: new T.Vector3() }, uExp: { value: 1 }, uHaze: { value: 6e4 }, uNight: { value: 0 }, uSh: { value: dt }, uShM: { value: new T.Matrix4() }, uShK: { value: new T.Vector4(1 / S, 1, 0, 0) }, uGreen: { value: 1 }, uEx: { value: 1 }, uCut: { value: new T.Vector4(0, 0, 1, 0) }, uFoc: { value: new T.Vector4(0, 0, 1, 0) }, tWave: { value: null }, tWall: { value: null }, tCut: { value: this.blank }, uT: { value: 0 }, uHome: { value: new T.Vector4(-9, 0, 0, 0) }, uHov: { value: new T.Vector2(-9, 0) }, uSee: { value: new T.Vector4() }, uFrame: { value: 0 }, uX: { value: new T.Vector3() }, uY: { value: new T.Vector3() }, uZ: { value: new T.Vector3() } };
  }
  private mat(s: { v: string; f?: string; d?: string }, u: Record<string, T.IUniform>, depth = false) {
    return new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: depth ? s.d! : s.v, fragmentShader: depth ? 'out vec4 o; void main() { o = vec4(1.); }' : s.f!, uniforms: { ...this.U, ...u }, side: depth ? T.DoubleSide : T.FrontSide, ...(depth ? { polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 } : {}) });
  }
  async load() {
    const s = this.tier === 0 ? '-s' : '', an = this.tier === 0 ? 2 : this.tier === 1 ? 2 : 8, d = this.dir;
    const [p, col, nor, dat, wav] = await Promise.all([pack(d + 'base.bin'), texture(`${d}base${s}.webp`, { srgb: true, aniso: an }), texture(`${d}base-n${s}.webp`, { aniso: an }), texture(`${d}base-d${s}.webp`, { aniso: 2 }), texture(d + 'waves.webp', { repeat: true, aniso: 2 })]);
    this.U.tWave.value = wav; const h = p.head, u = { uF: { value: new T.Vector4(h.c[0], h.c[1], h.W, h.H) }, uAx: { value: new T.Vector2(h.ax[0], h.ax[1]) }, tCol: { value: col }, tNor: { value: nor }, tDat: { value: dat } };
    const g = new T.BufferGeometry(); g.setAttribute('aV', new T.BufferAttribute(new Int16Array(p.bytes('v').buffer), 4)); g.setIndex(new T.BufferAttribute(new Uint32Array(p.bytes('i').buffer), 1)); const m = new T.Mesh(g, this.mat(BASE, u)); m.renderOrder = 2; this.base = m; this.put(m, this.mat(BASE, u, true));
    const sg = new T.BufferGeometry(), N = 48, P: number[] = [], I: number[] = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const f = (t: number) => { const v = t * 2 - 1; return Math.sign(v) * Math.pow(Math.abs(v), 3) * 26e4 + v * 1.2e4; }; P.push(f(i / N), f(j / N), 0); if (i < N && j < N) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); } } sg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); sg.setIndex(I);
    const sea = new T.Mesh(sg, this.mat(SEA, u)); sea.renderOrder = 3; sea.frustumCulled = false; this.scene.add(sea);
    const k = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: SKY.v, fragmentShader: SKY.f, uniforms: this.U, depthWrite: false })); k.renderOrder = 9; k.frustumCulled = false; this.scene.add(k);
    this.ready = true; this.shKey = ''; this.touch();
  }
  private put(m: T.Mesh, d: T.Material | null, to: T.Object3D = this.scene) { m.frustumCulled = false; m.matrixAutoUpdate = false; to.add(m); if (d) this.casters.push({ m, d }); }
  private open(key: AreaKey): Promise<void> {
    const w = this.wait.get(key); if (w) return w;
    const q = (async () => {
      const s = this.tier === 0 ? '-s' : '', d = this.dir, an = this.tier === 2 ? 8 : 2; if (!this.wall) { this.wall = await layers(d + 'walls.webp', 4, 2, an); this.U.tWall.value = this.wall; }
      const [p, col, dat] = await Promise.all([pack(d + key + '.bin'), texture(`${d}${key}${s}.webp`, { srgb: true, aniso: an }), texture(`${d}${key}-d${s}.webp`, { aniso: 2 })]);
      const c = p.head.c as [number, number], side = p.head.side as number, up = { value: 0 }, u = { uC: { value: new T.Vector2(c[0], c[1]) }, uSide: { value: side }, tCol: { value: col }, tDat: { value: dat }, uUp: up }, g = new T.Group(); g.visible = false; const geos: T.BufferGeometry[] = [];
      const add = (geo: T.BufferGeometry, S: { v: string; f?: string; d?: string }, cast: boolean, order: number) => { geos.push(geo); const m = new T.Mesh(geo, this.mat(S, u)); m.renderOrder = order; this.put(m, cast ? this.mat(S, u, true) : null, g); return m; };
      add(houses(p), HOUSE, true, 0);
      const so = new T.BufferGeometry(), sb = p.bytes('soil').buffer, sn = p.n('soil'), si = new T.InterleavedBuffer(new Int16Array(sb), 6), s8 = new T.InterleavedBuffer(new Int8Array(sb), 12); so.setAttribute('aPos', new T.InterleavedBufferAttribute(si, 4, 0)); so.setAttribute('aN', new T.InterleavedBufferAttribute(s8, 4, 8, true)); so.setIndex(new T.BufferAttribute(new Uint32Array(p.bytes('soilI').buffer), 1)); void sn; add(so, SOIL, true, 1);
      if (p.n('trees') > 1) { const ig = new T.InstancedBufferGeometry(), b = blob(this.tier === 1 ? 0 : 1); ig.index = b.index; ig.setAttribute('position', b.getAttribute('position')); ig.setAttribute('aI', new T.InstancedBufferAttribute(new Int16Array(p.bytes('trees').buffer), 4)); ig.instanceCount = p.n('trees'); add(ig, TREE, true, 0); }
      if (p.n('boats') > 1) { const ig = new T.InstancedBufferGeometry(), b = boat(); ig.index = b.index; for (const k of ['position', 'normal', 'aC']) ig.setAttribute(k, b.getAttribute(k)); ig.setAttribute('aI', new T.InstancedBufferAttribute(new Int16Array(p.bytes('boats').buffer), 4)); ig.instanceCount = p.n('boats'); add(ig, BOAT, false, 0); }
      this.scene.add(g); const model: Model = { key, g, c, side, up: 0, used: performance.now(), dat, free: () => { geos.forEach((x) => x.dispose()); col.dispose(); dat.dispose(); this.scene.remove(g); this.casters = this.casters.filter((x) => x.m.parent !== g); } }; (model as any).u = up; this.models.set(key, model); this.touch();
    })(); this.wait.set(key, q); q.catch(() => this.wait.delete(key)); return q;
  }
  // ---------- time ----------
  setTime(date: string, min: number, now = false) { if (this.want.date === date && Math.abs(this.want.min - min) < 0.01 && !now) return; const jump = this.want.date !== date; this.want = { date, min }; if (now || jump) this.min = min; this.sunNow(); this.touch(); }
  private sunNow() { this.sun = sunAt(maltaTime(this.want.date, this.min)); setSky(this.sky, this.sun); const m = +this.want.date.slice(5, 7) + +this.want.date.slice(8) / 31; this.green = 0.5 + 0.5 * Math.cos(((m - 3.0) / 12) * 2 * Math.PI); this.shKey = ''; }
  // ---------- camera ----------
  get target() { return this.goal; }
  jump(l: Partial<Look>) { this.look = { ...this.look, ...l }; this.goal = { ...this.look }; this.fly = null; this.vel = { x: 0, y: 0 }; this.touch(); }
  go(l: Partial<Look>, still = false) { this.goal = { ...this.goal, ...l }; if (this.fly && !still) { this.to(this.goal); return; } this.touch(); }
  nudge(dx: number, dy: number) { this.vel = { x: dx, y: dy }; this.touch(); }
  /** rise, cross and come down, the way a pilot would (van Wijk and Nuij) */
  to(l: Partial<Look>, quick = 1) {
    const a = { ...this.look }, b = { ...this.goal, ...l }; this.goal = { ...b }; this.vel = { x: 0, y: 0 }; b.az = a.az + wrap(b.az - a.az);
    const rho = 1.25, w0 = a.dist, w1 = b.dist, u1 = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)); let S: number, path: (s: number) => [number, number], r0 = 0;
    if (u1 < Math.min(w0, w1) * 0.02) { S = Math.abs(Math.log(w1 / w0)) / rho; const k = w1 < w0 ? -1 : 1; path = (s) => [S ? s / S : 1, w0 * Math.exp(k * rho * s)]; }
    else { const r2 = rho * rho, bi = (i: number) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * u1 * u1) / (2 * (i ? w1 : w0) * r2 * u1), ri = (i: number) => { const q = bi(i); return Math.log(Math.sqrt(q * q + 1) - q); }; r0 = ri(0); S = (ri(1) - r0) / rho; path = (s) => [((w0 / r2) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0))) / u1, (w0 * Math.cosh(r0)) / Math.cosh(rho * s + r0)]; }
    this.fly = { a, b, t: 0, d: Math.min(3.4, Math.max(0.7, S * 0.62)) / quick, S, r0, u1, path }; this.touch();
  }
  /** the look from which all these places fit inside the part of the frame that nothing covers */
  fit(pts: [number, number][], az: number, pitch: number, room = 0.94): Look {
    const a = az * R, p = pitch * R, r = [Math.cos(a), -Math.sin(a)], g = [Math.sin(a), Math.cos(a)], P = this.pad, W = Math.max(60, this.frameW - P.l - P.r) / this.frameW, H = Math.max(60, this.frameH - P.t - P.b) / this.frameH, ty = Math.tan((this.camera.fov / 2) * R), tx = (ty * this.frameW) / this.frameH;
    let x = pts.reduce((n, q) => n + q[0], 0) / pts.length, y = pts.reduce((n, q) => n + q[1], 0) / pts.length, d = 30000;
    for (let i = 0; i < 24; i++) { let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9; for (const [px, py] of pts) { const u = (px - x) * r[0] + (py - y) * r[1], v = (px - x) * g[0] + (py - y) * g[1], z = d + v * Math.cos(p), sx = u / (z * tx), sy = (v * Math.sin(p)) / (z * ty); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } const cx = ((x0 + x1) / 2) * d * tx, cy = (((y0 + y1) / 2) * d * ty) / Math.sin(p); x += r[0] * cx + g[0] * cy; y += r[1] * cx + g[1] * cy; d = Math.max(420, d * Math.max((x1 - x0) / 2 / (W * room), (y1 - y0) / 2 / (H * room), 1e-3)); }
    return { x, y, z: 0, dist: d, az, pitch };
  }
  /** slide the ground under a finger */
  shift(dx: number, dy: number) { this.fly = null; for (const o of [this.look, this.goal]) { o.x = Math.min(21000, Math.max(-21000, o.x + dx)); o.y = Math.min(17500, Math.max(-19000, o.y + dy)); } this.touch(); }
  /** come closer or go further, keeping one place where it is */
  zoomAt(f: number, at: [number, number] | null) { const G = this.goal, d = Math.min(62000, Math.max(260, G.dist * f)), k = d / G.dist; if (this.fly) { this.goal = { ...this.look }; this.fly = null; } const g = this.goal; if (at) { g.x = at[0] + (g.x - at[0]) * k; g.y = at[1] + (g.y - at[1]) * k; } g.dist = d; if (d > 12000 && g.pitch < 34) g.pitch = 34; this.touch(); }
  turn(daz: number, dp: number) { const g = this.goal; g.az += daz; g.pitch = Math.min(80, Math.max(16, g.pitch + dp)); this.touch(); }
  settle() { if (this.fly) { this.look = { ...this.goal }; this.fly = null; } this.look = { ...this.goal }; this.min = this.want.min; this.sunNow(); if (this.active) this.active.up = 1; this.foc = this.focus; this.touch(); }
  tick(dt: number, now: number): boolean {
    let busy = false; const L = this.look, G = this.goal;
    if (this.fly) {
      const f = this.fly; f.t = Math.min(1, f.t + dt / f.d); const t = f.t, e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, [u, w] = f.path(e * f.S), k = Math.min(1, Math.max(0, u)), m = t * t * (3 - 2 * t);
      L.x = f.a.x + (f.b.x - f.a.x) * k; L.y = f.a.y + (f.b.y - f.a.y) * k; L.dist = w; L.az = f.a.az + (f.b.az - f.a.az) * m; L.pitch = f.a.pitch + (f.b.pitch - f.a.pitch) * m; L.z = f.a.z + (f.b.z - f.a.z) * m; if (t >= 1) { this.look = { ...f.b }; this.goal = { ...f.b, az: f.b.az }; this.fly = null; this.onSettle?.(); } busy = true;
    } else {
      if (Math.abs(this.vel.x) + Math.abs(this.vel.y) > 0.5) { G.x += this.vel.x * dt; G.y += this.vel.y * dt; const q = Math.exp(-dt * 4.2); this.vel.x *= q; this.vel.y *= q; busy = true; }
      const k = 1 - Math.exp(-dt * 13), near = L.dist * 2e-4; let d = 0; for (const c of ['x', 'y', 'z'] as const) { const q = G[c] - L[c]; L[c] += q * k; d = Math.max(d, Math.abs(q) / near); }
      { const q = Math.log(G.dist / L.dist); L.dist *= Math.exp(q * k); d = Math.max(d, Math.abs(q) * 2000); } { const q = G.az - L.az; L.az += q * k; d = Math.max(d, Math.abs(q) * 20); } { const q = G.pitch - L.pitch; L.pitch += q * k; d = Math.max(d, Math.abs(q) * 20); } if (d > 1) busy = true;
    }
    if (Math.abs(this.want.min - this.min) > 0.02) { const q = this.want.min - this.min; this.min += q * (1 - Math.exp(-dt * 11)); if (Math.abs(q) < 0.4) this.min = this.want.min; this.sunNow(); busy = true; }
    // the neighbourhood under the camera stands up when we come close
    let best: AreaKey | null = null, bd = 1e9; if (L.dist < 9500) for (const k in this.areas) { const a = this.areas[k as AreaKey], d = Math.max(Math.abs(L.x - a.c[0]), Math.abs(L.y - a.c[1])) - a.side / 2; if (d < Math.min(900, L.dist * 0.3) && d < bd) { bd = d; best = k as AreaKey; } }
    const goingTo = this.fly ? this.goal : L; if (this.fly && goingTo.dist < 9500) for (const k in this.areas) { const a = this.areas[k as AreaKey]; if (Math.max(Math.abs(goingTo.x - a.c[0]), Math.abs(goingTo.y - a.c[1])) < a.side / 2) this.open(k as AreaKey); }
    if (best) this.open(best); const m = best ? this.models.get(best) ?? null : null;
    if (m !== this.active) { if (this.active && this.active !== m) { this.active.g.visible = false; this.active.up = 0; } this.active = m; if (m) { m.g.visible = true; m.used = now; } this.shKey = ''; this.onArea?.(m ? m.key : null); this.trim(); busy = true; }
    if (m && m.up < 1) { m.up = Math.min(1, m.up + dt / 1.15); (m as any).u.value = 1 - Math.pow(1 - m.up, 3); this.shKey = ''; busy = true; }
    const fw = m ? this.focus : 0; if (Math.abs(fw - this.foc) > 0.004) { this.foc += (fw - this.foc) * (1 - Math.exp(-dt * 4)); busy = true; }
    const hk = this.home && m && m.key === this.home.area ? 1 : 0; if (hk !== this.homeK) { this.homeK = hk; busy = true; }
    return busy;
  }
  private trim() { const keep = this.tier === 0 ? 1 : 3, l = [...this.models.values()].filter((x) => x !== this.active).sort((a, b) => b.used - a.used); while (l.length > keep) { const x = l.pop()!; x.free(); this.models.delete(x.key); this.wait.delete(x.key); } }
  resize(w: number, h: number) { this.frameW = w; this.frameH = h; this.camera.aspect = w / h; }
  /** how tall the ground is drawn: hills are lifted in the wide view and true close up */
  ex(d = this.look.dist) { const t = Math.min(1, Math.max(0, (d - 5200) / 15000)); return 1 + (this.exMax - 1) * t * t * (3 - 2 * t); }
  before(r: T.WebGLRenderer, w: number, h: number, i: number) {
    const L = this.look, c = this.camera, U = this.U, ex = this.ex(), ca = Math.cos(L.az * R), sa = Math.sin(L.az * R), cp = Math.cos(L.pitch * R), sp = Math.sin(L.pitch * R), P = this.pad; c.aspect = this.frameW / this.frameH;
    const vh = Math.tan((c.fov / 2) * R), free = (this.frameH - P.t - P.b) / this.frameH, ox = (P.l - P.r) / 2 / this.frameW, oy = (P.t - P.b) / 2 / this.frameH; void free;
    c.position.set(L.x - sa * cp * L.dist, L.y - ca * cp * L.dist, L.z * ex + sp * L.dist); c.near = Math.max(4, L.dist * 0.06); c.far = L.dist < 9000 ? 9e4 : 4e5; c.lookAt(L.x, L.y, L.z * ex);
    c.updateProjectionMatrix(); c.projectionMatrix.elements[8] -= ox * 2; c.projectionMatrix.elements[9] += oy * 2; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(); this.PV.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.PVI.copy(this.PV).invert();
    const X = U.uX.value as T.Vector3, Y = U.uY.value as T.Vector3, Z = U.uZ.value as T.Vector3; X.setFromMatrixColumn(c.matrixWorld, 0); Y.setFromMatrixColumn(c.matrixWorld, 1); Z.setFromMatrixColumn(c.matrixWorld, 2).negate(); Z.addScaledVector(X, (-ox * 2) * vh * c.aspect * -1 * -1).addScaledVector(Y, oy * 2 * vh); X.multiplyScalar(vh * c.aspect); Y.multiplyScalar(vh);
    U.uEye.value.copy(c.position); U.uExp.value = this.sky.exp; U.uNight.value = this.sky.night; U.uGreen.value = this.green; U.uEx.value = ex; U.uHaze.value = L.dist > 9000 ? Math.max(1.4e5, L.dist * 6.5) : 13000 + (L.dist / 9000) * 60000;
    const m = this.active; (U.uCut.value as T.Vector4).set(m ? m.c[0] : 0, m ? m.c[1] : 0, m ? m.side / 2 : 1, m ? 1 : 0); U.tCut.value = m ? m.dat : this.blank; (U.uFoc.value as T.Vector4).set(m ? m.c[0] : L.x, m ? m.c[1] : L.y, m ? m.side * 0.55 : 4000, this.foc);
    const H = this.home; if (H && m && m.key === H.area) (U.uHome.value as T.Vector4).set(H.id, H.z0, H.z1, H.lit); else (U.uHome.value as T.Vector4).x = -9; (U.uSee.value as T.Vector4).set(H?.x ?? 0, H?.y ?? 0, 0, H && H.x !== undefined && m && m.key === H.area ? 1 : 0); U.uFrame.value = i < 0 ? 0 : i + 1; (U.uHov.value as T.Vector2).set(this.hover, this.hover >= 0 ? 1 : 0);
    (U.uShK.value as T.Vector4).w = i < 0 ? 0.8 : i * 2.39996; this.shadow(r, i >= 0);
  }
  private shadow(r: T.WebGLRenderer, fine: boolean) {
    const S = this.sky.sun, U = this.U, on = S.z > 0.004 && this.ready, K = U.uShK.value as T.Vector4; K.z = on ? Math.min(1, S.z / 0.075) : 0; if (!on) return;
    const L = this.look, m = this.active, ex = this.ex(); let cx = L.x, cy = L.y, rad: number, hz: number;
    if (m && L.dist < 9500) { const full = m.side * 0.72; rad = Math.min(full, Math.max(210, L.dist * 0.62)); hz = 130; const q = rad >= full * 0.98; if (q) { cx = m.c[0]; cy = m.c[1]; } else { const g = rad * 0.16; cx = Math.round(cx / g) * g; cy = Math.round(cy / g) * g; rad *= 1.16; } const step = Math.pow(1.22, Math.ceil(Math.log(rad) / Math.log(1.22))); rad = Math.min(step, full * 1.02); }
    else { rad = L.dist > 26000 ? 25500 : Math.pow(1.3, Math.ceil(Math.log(L.dist * 0.85) / Math.log(1.3))); hz = 260 * ex; if (L.dist > 26000) { cx = -1368; cy = -680; } else { const g = rad * 0.2; cx = Math.round(cx / g) * g; cy = Math.round(cy / g) * g; } }
    const key = [cx | 0, cy | 0, rad | 0, S.x.toFixed(4), S.y.toFixed(4), S.z.toFixed(4), ex.toFixed(2), m ? m.key + m.up.toFixed(3) : '-', this.ready].join(); if (key === this.shKey) return; this.shKey = key;
    const u = new T.Vector3(-S.y, S.x, 0).normalize(), v = new T.Vector3().crossVectors(S, u), ry = rad * Math.abs(S.z) + hz * Math.hypot(S.x, S.y), C = new T.Vector3(cx, cy, hz * 0.3), rz = rad * 1.5 + 4000, M = U.uShM.value as T.Matrix4;
    M.set(u.x / rad, u.y / rad, u.z / rad, -u.dot(C) / rad, v.x / ry, v.y / ry, v.z / ry, -v.dot(C) / ry, -S.x / rz, -S.y / rz, -S.z / rz, S.dot(C) / rz, 0, 0, 0, 1); K.y = (rad * 2 / this.sh.width) * 1.25;
    const list = this.casters.filter((x) => (x.m === this.base ? !m || L.dist > 5000 || true : x.m.parent!.visible)), was = list.map((x) => { const p = x.m.parent!, mt = x.m.material; x.m.material = x.d; return [x.m, p, mt] as const; }); this.shScene.children = list.map((x) => x.m) as any;
    const sm = this.scene.matrixWorldAutoUpdate; r.setRenderTarget(this.sh); r.clear(); r.render(this.shScene, this.camera); r.setRenderTarget(null); this.shScene.children = []; was.forEach(([x, p, mt]) => { x.material = mt; x.parent = p; }); void sm; void fine;
  }
  after() { this.onDraw?.(); }
  private q = new T.Vector3(); private PV = new T.Matrix4(); private PVI = new T.Matrix4();
  /** a place on the ground, in pixels of the frame; w < 0 when it is behind the camera */
  project(x: number, y: number, z: number): { x: number; y: number; d: number; ok: boolean } { const q = this.q.set(x, y, z * this.ex()), d = q.distanceTo(this.camera.position); q.applyMatrix4(this.PV); return { x: (q.x * 0.5 + 0.5) * this.frameW, y: (0.5 - q.y * 0.5) * this.frameH, d, ok: q.z < 1 && Math.abs(q.x) < 1.2 && Math.abs(q.y) < 1.2 }; }
  /** where a pixel meets the ground plane */
  ground(px: number, py: number, z = this.look.z): [number, number] | null { const q = this.q.set((px / this.frameW) * 2 - 1, 1 - (py / this.frameH) * 2, 0.5).applyMatrix4(this.PVI).sub(this.camera.position).normalize(); if (q.z > -0.02) return null; const t = (z * this.ex() - this.camera.position.z) / q.z; return [this.camera.position.x + q.x * t, this.camera.position.y + q.y * t]; }
}

/** every wall is stored as one short record; here it gets its four corners back */
function houses(p: Awaited<ReturnType<typeof pack>>): T.BufferGeometry {
  const W = p.bytes('walls'), E = p.bytes('ent'), M = p.bytes('misc'), MI = new Uint32Array(p.bytes('miscI').buffer), nw = p.n('walls'), nm = p.n('misc'), n = nw * 4 + nm, w = new Int16Array(W.buffer), wu = new Uint16Array(W.buffer), e = new Int16Array(E.buffer), eu = new Uint16Array(E.buffer), m = new Int16Array(M.buffer), m8 = new Int8Array(M.buffer);
  const pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), uv = new Int16Array(n * 2), col = new Uint8Array(n * 4), ix = new Uint32Array(nw * 6 + MI.length); let k = 0;
  for (let i = 0; i < nw; i++) {
    const o = i * 8, ax = w[o], ay = w[o + 1], bx = w[o + 2], by = w[o + 3], lo = w[o + 4], hi = w[o + 5], en = wu[o + 6], bay = W[i * 16 + 14], own = eu[en * 4], vb = e[en * 4 + 1], q = en * 8 + 4, dx = (bx - ax) * 0.05, dy = (by - ay) * 0.05, L = Math.hypot(dx, dy) || 1, nx = Math.round((dy / L) * 127), ny = Math.round((-dx / L) * 127), blind = L <= 1.9, st = blind ? 7 : E[q + 3], us = bay * 3.2, ue = us + (blind ? L : Math.max(1, Math.round(L / 3.2)) * 3.2);
    for (let j = 0; j < 4; j++) { const v = i * 4 + j, r = j === 1 || j === 2, t = j > 1, z = t ? hi : lo; pos[v * 4] = r ? bx : ax; pos[v * 4 + 1] = r ? by : ay; pos[v * 4 + 2] = z; pos[v * 4 + 3] = own; nor[v * 4] = nx; nor[v * 4 + 1] = ny; nor[v * 4 + 3] = st; uv[v * 2] = (r ? ue : us) * 100; uv[v * 2 + 1] = (z - vb) * 5; col[v * 4] = E[q]; col[v * 4 + 1] = E[q + 1]; col[v * 4 + 2] = E[q + 2]; col[v * 4 + 3] = 255; }
    const a = i * 4; ix[k++] = a; ix[k++] = a + 1; ix[k++] = a + 2; ix[k++] = a; ix[k++] = a + 2; ix[k++] = a + 3;
  }
  const b = nw * 4; for (let i = 0; i < nm; i++) { const v = b + i; for (let j = 0; j < 4; j++) { pos[v * 4 + j] = m[i * 8 + j]; nor[v * 4 + j] = m8[i * 16 + 8 + j]; col[v * 4 + j] = M[i * 16 + 12 + j]; } }
  for (let i = 0; i < MI.length; i++) ix[k++] = MI[i] + b;
  const g = new T.BufferGeometry(); g.setAttribute('aPos', new T.BufferAttribute(pos, 4)); g.setAttribute('aN', new T.BufferAttribute(nor, 4, true)); g.setAttribute('aUv', new T.BufferAttribute(uv, 2)); g.setAttribute('aT', new T.BufferAttribute(col, 4, true)); g.setIndex(new T.BufferAttribute(ix, 1)); void HD; return g;
}
function blob(d: number) {
  const g = new T.IcosahedronGeometry(1, d), p = g.getAttribute('position'), m = new Map<string, number>(), P: number[] = [], I: number[] = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = [x, y, z].map((v) => v.toFixed(3)).join(); let j = m.get(k); if (j === undefined) { j = P.length / 3; m.set(k, j); const s = 1 + 0.16 * Math.sin(x * 5 + y * 7 + z * 3); P.push(x * s, y * s, z * s); } I.push(j); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setIndex(I); return o;
}
/** a small boat one unit long: hull, stripe, deck, cabin and, for sailing boats, a mast */
function boat() {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], quad = (a: number[], b: number[], c: number[], d: number[], k: number, f = 0) => { const u = b.map((v, i) => v - a[i]), v = d.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, i = P.length / 3; for (const q of [a, b, c, d]) { P.push(...q); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(k, 0, f); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const S: [number, number, number][] = [[-0.5, 0.11, 0.105], [-0.2, 0.155, 0.1], [0.15, 0.145, 0.115], [0.38, 0.075, 0.14], [0.5, 0.004, 0.165]];
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const [x0, y0, z0] = S[i], [x1, y1, z1] = S[i + 1], w = 0.68, a = [x0, s * y0 * 0.7, 0], b = [x1, s * y1 * 0.7, 0], c = [x1, s * y1 * 0.94, z1 * w], d = [x0, s * y0 * 0.94, z0 * w], e = [x1, s * y1, z1], f = [x0, s * y0, z0]; if (s < 0) { quad(a, b, c, d, 0); quad(d, c, e, f, 1); } else { quad(b, a, d, c, 0); quad(c, d, f, e, 1); } }
  for (let i = 0; i < 4; i++) { const [x0, y0, z0] = S[i], [x1, y1, z1] = S[i + 1]; quad([x0, -y0 * 0.9, z0 * 0.86], [x1, -y1 * 0.9, z1 * 0.86], [x1, y1 * 0.9, z1 * 0.86], [x0, y0 * 0.9, z0 * 0.86], 2); }
  quad([-0.5, 0.11, 0], [-0.5, -0.11, 0], [-0.5, -0.11, 0.105], [-0.5, 0.11, 0.105], 0);
  const box = (x0: number, x1: number, y: number, z0: number, z1: number, k: number, f = 0) => { quad([x0, -y, z1], [x1, -y, z1], [x1, y, z1], [x0, y, z1], k, f); quad([x0, -y, z0], [x1, -y, z0], [x1, -y, z1], [x0, -y, z1], k, f); quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], k, f); quad([x1, -y, z0], [x1, y, z0], [x1, y, z1], [x1, -y, z1], k, f); quad([x0, y, z0], [x0, -y, z0], [x0, -y, z1], [x0, y, z1], k, f); };
  box(-0.22, 0.14, 0.085, 0.09, 0.19, 3); box(-0.012, 0.012, 0.012, 0.15, 1.25, 3, -1); box(-0.42, 0, 0.016, 0.24, 0.27, 3, -1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
