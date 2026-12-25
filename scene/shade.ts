import * as T from 'three';

export type Caster = { m: T.Mesh; d: T.Material };
type Part = Caster & { from: number; n: number; cost: number };
const target = (S: number) => { const dt = new T.DepthTexture(S, S, T.UnsignedIntType); dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(S, S, { depthTexture: dt, format: T.RedFormat, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); };

/**
 * A shadow map drawn a slice at a time. While the sun or the camera moves, each picture draws only part of the next map
 * and goes on using the last finished one, so that no single picture has to wait for a whole town. At rest it is drawn in one go.
 */
export class Shade {
  key = ''; matrix = new T.Matrix4(); wide = 1; private front: T.WebGLRenderTarget; private back: T.WebGLRenderTarget; private left: Part[] = []; private next = { key: '', matrix: new T.Matrix4(), wide: 1 }; private s = new T.Scene();
  /** budget: how many corners one picture may spend on shadows */
  constructor(public size: number, public budget: number) { this.front = target(size); this.back = target(size); this.s.matrixWorldAutoUpdate = false; }
  get map() { return this.front.depthTexture!; }
  get running() { return this.left.length > 0; }
  begin(r: T.WebGLRenderer, key: string, matrix: T.Matrix4, wide: number, list: Caster[]) {
    this.next.key = key; this.next.matrix.copy(matrix); this.next.wide = wide; this.left = [];
    for (const c of list) {
      const g = c.m.geometry, all = g.index ? g.index.count : g.getAttribute('position').count, many = (g as T.InstancedBufferGeometry).isInstancedBufferGeometry ? (g as T.InstancedBufferGeometry).instanceCount : 0;
      if (many || all <= this.budget) this.left.push({ ...c, from: 0, n: Infinity, cost: all * Math.max(1, many) }); else { const k = Math.ceil(all / this.budget), n = Math.ceil(all / k / 3) * 3; for (let i = 0; i < all; i += n) this.left.push({ ...c, from: i, n: Math.min(n, all - i), cost: n }); }
    }
    r.setRenderTarget(this.back); r.clear(); r.setRenderTarget(null);
  }
  /** draw the next slice, or all of them; true once the new map has taken over */
  step(r: T.WebGLRenderer, cam: T.Camera, uM: T.IUniform<T.Matrix4>, all = false): boolean {
    if (!this.left.length) return false; let spent = 0; uM.value.copy(this.next.matrix); r.setRenderTarget(this.back);
    while (this.left.length && (all || !spent || spent + this.left[0].cost <= this.budget * 1.15)) {
      const p = this.left.shift()!, up = p.m.parent, mt = p.m.material; spent += p.cost; p.m.material = p.d; p.m.geometry.setDrawRange(p.from, p.n); this.s.children = [p.m]; r.render(this.s, cam); this.s.children = []; p.m.geometry.setDrawRange(0, Infinity); p.m.material = mt; p.m.parent = up;
    }
    r.setRenderTarget(null); const end = !this.left.length; if (end) { [this.front, this.back] = [this.back, this.front]; this.key = this.next.key; this.matrix.copy(this.next.matrix); this.wide = this.next.wide; } uM.value.copy(this.matrix); return end;
  }
  drop() { this.left = []; }
  dispose() { this.left = []; this.front.depthTexture?.dispose(); this.back.depthTexture?.dispose(); this.front.dispose(); this.back.dispose(); }
}
