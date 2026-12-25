import * as T from 'three';

/** one thing the stage can show: the islands, or the inside of a home */
export interface View {
  scene: T.Scene; camera: T.PerspectiveCamera;
  /** move things on; true while something is still moving */
  tick(dt: number, now: number): boolean;
  /** just before a picture is drawn; i is the number of the fine sample, -1 while moving */
  before(r: T.WebGLRenderer, w: number, h: number, i: number): void;
  resize(w: number, h: number): void;
  after?(): void;
}
const BLIT = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const SAMPLES = 14;

/** One canvas for the whole site. It draws only when something changes, and once everything rests it lays several slightly shifted pictures over each other until every edge is clean. */
export class Stage {
  canvas: HTMLCanvasElement; r: T.WebGLRenderer; view: View | null = null; tier: 0 | 1 | 2; w = 2; h = 2;
  private n = 0; private dirty = true; private raf = 0; private last = 0; private one: T.WebGLRenderTarget; private sum: T.WebGLRenderTarget; private quad: T.Mesh; private flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private add: T.ShaderMaterial; private show: T.ShaderMaterial; private s2 = new T.Scene(); private ro?: ResizeObserver; private rest = 0; private slow = 1; private times: number[] = [];
  reduced = false;
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'stage'; this.canvas.setAttribute('aria-hidden', 'true');
    this.r = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.r.autoClear = false; this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.toneMapping = T.NoToneMapping; this.r.info.autoReset = false;
    const gl = this.r.getContext(), ex = gl.getExtension('WEBGL_debug_renderer_info'), name = String(ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : ''), touch = matchMedia('(pointer: coarse)').matches;
    this.tier = touch && Math.min(screen.width, screen.height) < 820 ? 0 : /Intel(?!.*(Arc|Xe|Iris))|SwiftShader|llvmpipe|Microsoft Basic/i.test(name) ? 1 : 2;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.one = new T.WebGLRenderTarget(2, 2, { depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
    this.sum = new T.WebGLRenderTarget(2, 2, { depthBuffer: false, type: half ? T.HalfFloatType : T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
    this.add = new T.ShaderMaterial({ vertexShader: BLIT, fragmentShader: `uniform sampler2D t; uniform float a; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(t, v).rgb, a); }`, uniforms: { t: { value: this.one.texture }, a: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor });
    this.show = new T.ShaderMaterial({ vertexShader: BLIT, fragmentShader: `uniform sampler2D t; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb; float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; gl_FragColor = vec4(c + d / 255., 1.); }`, uniforms: { t: { value: this.sum.texture } }, depthTest: false, depthWrite: false });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.add); this.quad.frustumCulled = false; this.s2.add(this.quad);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.touch(); });
  }
  /** move the canvas into a page's frame */
  mount(slot: HTMLElement) {
    this.ro?.disconnect(); slot.prepend(this.canvas); this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(slot); this.fit();
  }
  unmount(slot: HTMLElement) { if (this.canvas.parentElement === slot) { this.ro?.disconnect(); this.canvas.remove(); cancelAnimationFrame(this.raf); this.raf = 0; } }
  use(v: View | null) { this.view = v; if (v) { v.resize(this.w, this.h); this.touch(); } }
  private fit() {
    const p = this.canvas.parentElement; if (!p) return; const w = Math.max(2, p.clientWidth), h = Math.max(2, p.clientHeight); if (w === this.w && h === this.h) { this.touch(); return; }
    this.w = w; this.h = h; this.view?.resize(w, h); this.touch();
  }
  /** wait for a moment in which nothing moves */
  idle = () => new Promise<void>((ok) => { const f = () => { if (document.hidden || performance.now() - this.rest < 350) setTimeout(f, 150); else ok(); }; setTimeout(f, 90); });
  /** something changed: draw again */
  touch = () => { this.dirty = true; if (!this.raf && this.canvas.parentElement) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } };
  private size(k: number) { const W = Math.round(this.w * k), H = Math.round(this.h * k); if (this.canvas.width !== W || this.canvas.height !== H) { this.r.setPixelRatio(1); this.r.setSize(W, H, false); } return [W, H] as const; }
  private dpr(rest: boolean) {
    const d = Math.min(devicePixelRatio || 1, this.tier === 1 ? 1.5 : 2), px = this.w * this.h, cap = Math.sqrt((this.tier === 1 ? 2.2e6 : this.tier === 0 ? 2.4e6 : 6e6) / px);
    return rest ? Math.min(d, Math.max(cap, 0.8)) : Math.min(d, this.tier === 1 ? 0.86 : this.tier === 0 ? 1.35 : 2) * this.slow;
  }
  frame = (t: number) => {
    this.raf = 0; const v = this.view; if (!v || !this.canvas.parentElement || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (t - this.last) / 1000)), gap = t - this.last; this.last = t;
    const busy = v.tick(dt, t); this.r.info.reset();
    if (busy || this.dirty) {
      this.dirty = false; this.n = 0; this.rest = t; if (busy) this.pace(gap);
      const [W, H] = this.size(this.dpr(false)); v.camera.clearViewOffset(); v.before(this.r, W, H, -1); this.r.setRenderTarget(null); this.r.clear(); this.r.render(v.scene, v.camera); v.after?.();
      this.raf = requestAnimationFrame(this.frame); return;
    }
    if (t - this.rest < 90) { this.raf = requestAnimationFrame(this.frame); return; }
    if (this.n < SAMPLES) { this.fine(this.n++); if (this.n < SAMPLES) this.raf = requestAnimationFrame(this.frame); }
  };
  /** slower machines get fewer pixels while things move */
  private pace(gap: number) {
    if (gap > 4 && gap < 200) this.times.push(gap); if (this.times.length < 24) return; const m = this.times.sort((a, b) => a - b)[14]; this.times = [];
    if (m > 25 && this.slow > 0.62) this.slow = Math.max(0.6, this.slow * 0.86); else if (m < 17.5 && this.slow < 1) this.slow = Math.min(1, this.slow * 1.05);
  }
  private fine(i: number) {
    const v = this.view!, k = this.dpr(true), W = Math.round(this.w * k), H = Math.round(this.h * k); if (this.one.width !== W || this.one.height !== H) { this.one.setSize(W, H); this.sum.setSize(W, H); }
    const h = (n: number, b: number) => { let f = 1, r = 0; while (n) { f /= b; r += f * (n % b); n = (n / b) | 0; } return r; };
    v.camera.setViewOffset(W, H, h(i + 1, 2) - 0.5, h(i + 1, 3) - 0.5, W, H); v.before(this.r, W, H, i); this.r.setRenderTarget(this.one); this.r.clear(); this.r.render(v.scene, v.camera); v.camera.clearViewOffset();
    this.add.uniforms.a.value = 1 / (i + 1); this.quad.material = this.add; this.r.setRenderTarget(this.sum); this.r.render(this.s2, this.flat);
    this.size(k); this.quad.material = this.show; this.r.setRenderTarget(null); this.r.render(this.s2, this.flat); v.after?.();
  }
  /** a finished picture, for tests and stills */
  still(samples = SAMPLES) { const v = this.view!; cancelAnimationFrame(this.raf); this.raf = 0; let g = 0; while (v.tick(0.05, performance.now()) && g++ < 400); for (let i = 0; i < samples; i++) this.fine(i); return this.canvas.toDataURL('image/jpeg', 0.92); }
}
let one: Stage | null = null, bad = false;
/** null where the browser cannot draw in 3D */
export function stage(): Stage | null { if (one || bad) return one; try { one = new Stage(); } catch { bad = true; } return one; }
