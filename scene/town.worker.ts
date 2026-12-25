import { town } from './pack';
/* unpacks a neighbourhood away from the page, so that the camera keeps gliding while it loads */
const me = self as unknown as { onmessage: (e: MessageEvent<{ id: number; url: string }>) => void; postMessage: (m: unknown, t?: Transferable[]) => void };
me.onmessage = async ({ data: { id, url } }) => {
  try { const t = await town(url), h = t.houses; me.postMessage({ id, t }, [h.pos.buffer, h.nor.buffer, h.uv.buffer, h.col.buffer, h.ix.buffer, t.soil, t.soilI, t.trees, t.boats]); } catch (e) { me.postMessage({ id, bad: String(e) }); }
};
