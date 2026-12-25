import 'server-only';
import { cache } from 'react';
import AREAS from './areas.json';
import PLANS from './plans.json';
import MASKS from './sunmasks.json';
import { readDesk, type Added } from './desk';
import { HOMES, PLACES, type AreaId, type Home, type Listing, type SunDays } from './homes';
import { FIXED, spans, type DayId, type Masks } from './sunlight';
import { openMasks } from './opensky';
import { maltaNow } from './sun';

export const today = () => maltaNow().date;
export const masksOf = (slug: string): Masks => (MASKS as Record<string, Masks>)[slug] ?? {};
const done = new Map<string, SunDays[DayId]>();
/** hours of sun in every room on one day; worked out once per day and home */
function sunOn(key: string, m: Masks, date: string) { const k = key + date; let v = done.get(k); if (!v) { v = Object.fromEntries(Object.entries(m).map(([r, b]) => [r, spans(b, date, r.startsWith('deck:') ? 1 : undefined)])); if (done.size > 900) done.clear(); done.set(k, v); } return v; }
export const sunDays = (key: string, m: Masks): SunDays => ({ today: sunOn(key, m, today()), dec: sunOn(key, m, FIXED.dec), mar: sunOn(key, m, FIXED.mar), jun: sunOn(key, m, FIXED.jun) });

export function fromAdded(a: Added): { home: Home; masks: Masks } {
  const p = PLANS[a.plan as keyof typeof PLANS], base = HOMES.find((h) => h.slug === p.like)!, area = a.area as AreaId, pl = PLACES.find((x) => x.area === area)!, c = (AREAS as any)[area].c as [number, number], k = [...a.slug].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7), t = (a.faces * Math.PI) / 180;
  return { masks: openMasks(p as any, a.faces, a.floor), home: { ...base, slug: a.slug, name: a.name, means: '', deal: a.deal, price: a.price, lift: a.lift, title: `${base.beds ? `${base.beds}-bedroom ` : ''}${base.kind.toLowerCase()} you added`, about: 'You added this home at the demo desk. Its hours of sun are worked out for an open street, and its plan is lent by a home of the same layout.', extras: [], area, place: pl.name, placeId: pl.id, faces: a.faces, floor: a.floor, floors: a.floors, sea: false, x: c[0] + (k % 41) * 14 - 280, y: c[1] + (k % 37) * 14 - 250, bid: -1, n: [Math.sin(t), Math.cos(t)], like: base.slug, turnedFrom: base.faces } };
}
export const listings = cache(async (all = false): Promise<Listing[]> => {
  const d = await readDesk(), out: Listing[] = HOMES.map((h) => { const e = d.edits[h.slug]; return { ...h, price: e?.price ?? h.price, status: e?.status ?? 'open', edited: !!e, sun: sunDays(h.slug, masksOf(h.slug)) }; });
  for (const a of d.added) { const { home, masks } = fromAdded(a), e = d.edits[a.slug]; out.push({ ...home, price: e?.price ?? home.price, status: e?.status ?? 'open', mine: true, sun: sunDays(`${a.slug}${a.plan}${a.faces}${a.floor}`, masks) }); }
  return all ? out : out.filter((x) => x.status !== 'hidden');
});
export const listing = cache(async (slug: string) => (await listings(true)).find((x) => x.slug === slug) ?? null);
