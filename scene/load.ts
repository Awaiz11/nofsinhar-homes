import * as T from 'three';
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

export async function picture(url: string): Promise<ImageBitmap> {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
export async function texture(url: string, o: { srgb?: boolean; repeat?: boolean; aniso?: number; mips?: boolean } = {}): Promise<T.Texture> {
  const t = new T.Texture(await picture(url) as any);
  t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = o.srgb ? T.SRGBColorSpace : T.NoColorSpace; t.generateMipmaps = o.mips !== false;
  t.minFilter = o.mips !== false ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = o.repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = o.aniso ?? 1; t.needsUpdate = true;
  return t;
}
/** cut a sheet of cells into layers, so that every wall can repeat without bleeding into its neighbour */
export async function layers(url: string, cols: number, rows: number, aniso = 1): Promise<T.DataArrayTexture> {
  const b = await picture(url), w = b.width / cols, h = b.height / rows, c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0);
  const d = new Uint8Array(w * h * 4 * cols * rows);
  for (let i = 0; i < cols * rows; i++) d.set(g.getImageData((i % cols) * w, ((i / cols) | 0) * h, w, h).data, i * w * h * 4);
  const t = new T.DataArrayTexture(d, w, h, cols * rows); t.format = T.RGBAFormat; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  b.close(); return t;
}
