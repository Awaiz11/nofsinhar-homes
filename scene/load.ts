import * as T from 'three';
import { town, type Town } from './pack';
export { pack } from './pack';

let hand: Worker | null | undefined, asked = 0; const open = new Map<number, { url: string; ok: (t: Town) => void; no: (e: unknown) => void }>();
/** unpack a neighbourhood in the background, or here where that is not possible */
export function openTown(path: string): Promise<Town> {
  const url = new URL(path, location.href).href;
  if (hand === undefined) try {
    hand = new Worker(new URL('./town.worker.ts', import.meta.url), { type: 'module' });
    hand.onmessage = ({ data }) => { const w = open.get(data.id); if (!w) return; open.delete(data.id); if (data.t) w.ok(data.t); else w.no(new Error(data.bad)); };
    hand.onerror = () => { hand = null; const l = [...open.values()]; open.clear(); for (const w of l) town(w.url).then(w.ok, w.no); };
  } catch { hand = null; }
  if (!hand) return town(url); return new Promise((ok, no) => { const id = ++asked; open.set(id, { url, ok, no }); hand!.postMessage({ id, url }); });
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
