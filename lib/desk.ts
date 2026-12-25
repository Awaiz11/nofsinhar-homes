import 'server-only';
import { cookies } from 'next/headers';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';

/** what one visitor changed in the demo: prices, statuses, homes they added, viewings they booked */
export type Status = 'open' | 'reserved' | 'hidden';
export type Edit = { price?: number; status?: Status };
export type Viewing = { id: string; slug: string; day: string; min: number; name: string; email: string; note?: string; status: 'new' | 'confirmed' | 'declined'; made: number };
export type Added = { slug: string; name: string; deal: 'rent' | 'sale'; price: number; area: string; plan: string; faces: number; floor: number; floors: number; lift: boolean };
export type Desk = { edits: Record<string, Edit>; viewings: Viewing[]; added: Added[] };
const EMPTY = (): Desk => ({ edits: {}, viewings: [], added: [] }), DAY = 864e5, JAR = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 86400 };
export const hasDb = () => !!process.env.DATABASE_URL;

/* Without a database the desk travels in the visitor's own cookie, packed small. With one, only an id does. */
export async function readDesk(): Promise<Desk> {
  const jar = await cookies();
  if (hasDb()) { const v = jar.get('nof_id')?.value; return v ? (await import('./db')).read(v) : EMPTY(); }
  const c = jar.get('nof_desk')?.value; if (!c) return EMPTY();
  try { const d = JSON.parse(inflateRawSync(Buffer.from(c, 'base64url'), { maxOutputLength: 60000 }).toString()) as Desk; return { edits: d.edits ?? {}, viewings: (d.viewings ?? []).filter((x) => Date.now() - x.made < DAY), added: d.added ?? [] }; } catch { return EMPTY(); }
}
async function visitor() { const jar = await cookies(); let v = jar.get('nof_id')?.value; if (!v) { v = randomUUID(); jar.set('nof_id', v, JAR); } return v; }
async function write(d: Desk) {
  const jar = await cookies(); let s = ''; for (;;) { s = deflateRawSync(JSON.stringify(d), { level: 9 }).toString('base64url'); if (s.length < 3700) break; if (d.viewings.length > 1) d.viewings.shift(); else if (d.added.length) d.added.shift(); else break; } jar.set('nof_desk', s, JAR);
}
export async function saveEdit(slug: string, e: Edit) { if (hasDb()) return (await import('./db')).saveEdit(await visitor(), slug, e); const d = await readDesk(); d.edits[slug] = { ...d.edits[slug], ...e }; await write(d); }
export async function addViewing(v: Omit<Viewing, 'id' | 'status' | 'made'>): Promise<Viewing> { const n: Viewing = { ...v, id: randomUUID().slice(0, 8), status: 'new', made: Date.now() }; if (hasDb()) { await (await import('./db')).addViewing(await visitor(), n); return n; } const d = await readDesk(); d.viewings.push(n); await write(d); return n; }
export async function setViewing(id: string, status: Viewing['status']) { if (hasDb()) return (await import('./db')).setViewing(await visitor(), id, status); const d = await readDesk(), v = d.viewings.find((x) => x.id === id); if (v) { v.status = status; await write(d); } }
export async function addHome(h: Added) { if (hasDb()) return (await import('./db')).addHome(await visitor(), h); const d = await readDesk(); d.added = [...d.added.filter((x) => x.slug !== h.slug), h].slice(-3); await write(d); }
export async function dropHome(slug: string) { if (hasDb()) return (await import('./db')).dropHome(await visitor(), slug); const d = await readDesk(); d.added = d.added.filter((x) => x.slug !== slug); await write(d); }
export async function resetDesk() { const jar = await cookies(); if (hasDb()) { const v = jar.get('nof_id')?.value; if (v) await (await import('./db')).reset(v); } jar.delete('nof_desk'); jar.delete('nof_id'); }
