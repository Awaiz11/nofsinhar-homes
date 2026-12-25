import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type Sec = { k: string; t: 'v' | 'i'; n: number; s: number; at: number; len: number };
export type Pack = { head: Record<string, any>; n: (k: string) => number; bytes: (k: string) => Uint8Array };

/** one packed file: a short header, then point and face lists */
export async function pack(url: string): Promise<Pack> {
  const [res] = await Promise.all([fetch(url), MeshoptDecoder.ready]);
  if (!res.ok || !res.body) throw new Error(url + ' ' + res.status);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  const h = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, h)));
  const S: Record<string, Sec> = Object.fromEntries((head.secs as Sec[]).map((s) => [s.k, s]));
  return {
    head, n: (k) => S[k].n,
    bytes(k) {
      const s = S[k], src = new Uint8Array(buf, 4 + h + s.at, s.len), out = new Uint8Array(s.n * s.s);
      if (s.t === 'v') MeshoptDecoder.decodeVertexBuffer(out, s.n, s.s, src); else MeshoptDecoder.decodeIndexBuffer(out, s.n, 4, src);
      return out;
    },
  };
}

export type Houses = { pos: Int16Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; uv: Int16Array<ArrayBuffer>; col: Uint8Array<ArrayBuffer>; ix: Uint32Array<ArrayBuffer> };
export type Town = { c: [number, number]; side: number; houses: Houses; soil: ArrayBuffer; soilI: ArrayBuffer; trees: ArrayBuffer; nTrees: number; boats: ArrayBuffer; nBoats: number };
/** every wall is stored as one short record; here it gets its four corners back */
function houses(p: Pack): Houses {
  const W = p.bytes('walls'), E = p.bytes('ent'), M = p.bytes('misc'), MI = new Uint32Array(p.bytes('miscI').buffer), nw = p.n('walls'), nm = p.n('misc'), n = nw * 4 + nm, w = new Int16Array(W.buffer), wu = new Uint16Array(W.buffer), e = new Int16Array(E.buffer), eu = new Uint16Array(E.buffer), m = new Int16Array(M.buffer), m8 = new Int8Array(M.buffer);
  const pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), uv = new Int16Array(n * 2), col = new Uint8Array(n * 4), ix = new Uint32Array(nw * 6 + MI.length); let k = 0;
  for (let i = 0; i < nw; i++) {
    const o = i * 8, ax = w[o], ay = w[o + 1], bx = w[o + 2], by = w[o + 3], lo = w[o + 4], hi = w[o + 5], en = wu[o + 6], bay = W[i * 16 + 14], own = eu[en * 4], vb = e[en * 4 + 1], q = en * 8 + 4, dx = (bx - ax) * 0.05, dy = (by - ay) * 0.05, L = Math.hypot(dx, dy) || 1, nx = Math.round((dy / L) * 127), ny = Math.round((-dx / L) * 127), blind = L <= 1.9, st = blind ? 7 : E[q + 3], us = bay * 3.2, ue = us + (blind ? L : Math.max(1, Math.round(L / 3.2)) * 3.2);
    for (let j = 0; j < 4; j++) { const v = i * 4 + j, r = j === 1 || j === 2, t = j > 1, z = t ? hi : lo; pos[v * 4] = r ? bx : ax; pos[v * 4 + 1] = r ? by : ay; pos[v * 4 + 2] = z; pos[v * 4 + 3] = own; nor[v * 4] = nx; nor[v * 4 + 1] = ny; nor[v * 4 + 3] = st; uv[v * 2] = (r ? ue : us) * 100; uv[v * 2 + 1] = (z - vb) * 5; col[v * 4] = E[q]; col[v * 4 + 1] = E[q + 1]; col[v * 4 + 2] = E[q + 2]; col[v * 4 + 3] = 255; }
    const a = i * 4; ix[k++] = a; ix[k++] = a + 1; ix[k++] = a + 2; ix[k++] = a; ix[k++] = a + 2; ix[k++] = a + 3;
  }
  const b = nw * 4; for (let i = 0; i < nm; i++) { const v = b + i; for (let j = 0; j < 4; j++) { pos[v * 4 + j] = m[i * 8 + j]; nor[v * 4 + j] = m8[i * 16 + 8 + j]; col[v * 4 + j] = M[i * 16 + 12 + j]; } }
  for (let i = 0; i < MI.length; i++) ix[k++] = MI[i] + b; return { pos, nor, uv, col, ix };
}
/** a whole neighbourhood, ready for the graphics card */
export async function town(url: string): Promise<Town> {
  const p = await pack(url), b = (k: string) => p.bytes(k).buffer as ArrayBuffer;
  return { c: p.head.c, side: p.head.side, houses: houses(p), soil: b('soil'), soilI: b('soilI'), trees: b('trees'), nTrees: p.n('trees'), boats: b('boats'), nBoats: p.n('boats') };
}
