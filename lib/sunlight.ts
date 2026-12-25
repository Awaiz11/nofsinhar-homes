import { daylight, maltaTime, sunAt } from './sun';

/**
 * How much sun a room gets. For every home we traced which directions of sky its windows can see past the real houses,
 * hills, balconies and window frames around it. One small table per room: 49 compass steps by 33 heights,
 * each holding the size of the sunbeam that would come in from there, in square metres times 25.
 */
export type Masks = Record<string, string>;
export type Span = [number, number];
const NA = 49, NE = 33, AZ0 = 60;
const cache = new Map<string, Uint8Array>();
function bytes(b64: string): Uint8Array {
  let u = cache.get(b64); if (u) return u;
  if (typeof Buffer !== 'undefined') u = new Uint8Array(Buffer.from(b64, 'base64')); else { const s = atob(b64); u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); }
  cache.set(b64, u); return u;
}
/** square metres of sunbeam entering at this sun position */
export function beam(mask: string, az: number, el: number): number {
  if (el <= 0) return 0; const m = bytes(mask), a = Math.min(NA - 1.001, Math.max(0, (az - AZ0) / 5)), e = Math.min(NE - 1.001, el / 2.5), i = a | 0, j = e | 0, u = a - i, v = e - j, g = (x: number, y: number) => m[x * NE + y];
  return ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v) / 25;
}
/** a room counts as sunny from a quarter of a square metre of sun: about a cushion's worth */
export const ENOUGH = 0.25;
const track = new Map<string, { t: number; az: number; el: number }[]>();
/** the sun every five minutes of a day */
function course(date: string) { let c = track.get(date); if (!c) { const d = daylight(date); c = []; for (let t = Math.ceil(d.rise / 5) * 5; t <= d.set; t += 5) c.push({ t, ...sunAt(maltaTime(date, t)) }); track.set(date, c); } return c; }
export function spans(mask: string | undefined, date: string, need = ENOUGH): Span[] {
  if (!mask) return []; const out: Span[] = [], c = course(date); let from = -1;
  for (let k = 0; k <= c.length; k++) { const s = c[k], t = s ? s.t : c[k - 1].t + 5, on = !!s && beam(mask, s.az, s.el) >= need; if (on && from < 0) from = t; if (!on && from >= 0) { if (t - from >= 10) out.push([from, t]); from = -1; } }
  // a window bar or a neighbour's chimney does not end the sun in a room
  return out.reduce<Span[]>((r, s) => { const l = r[r.length - 1]; if (l && s[0] - l[1] <= 15) l[1] = s[1]; else r.push([s[0], s[1]]); return r; }, []);
}
export const total = (s: Span[]) => s.reduce((n, [a, b]) => n + b - a, 0);
export const within = (s: Span[], a: number, b: number) => s.reduce((n, [x, y]) => n + Math.max(0, Math.min(y, b) - Math.max(x, a)), 0);
export const isLit = (s: Span[], t: number) => s.some(([a, b]) => t >= a && t < b);

/** the days a visitor can choose between */
export type DayId = 'today' | 'dec' | 'mar' | 'jun';
export const FIXED: Record<Exclude<DayId, 'today'>, string> = { dec: '2026-12-21', mar: '2027-03-20', jun: '2027-06-21' };
export type Times = { id: 'morning' | 'midday' | 'evening'; label: string; short: string; from: number; to: number };
export const TIMES: Times[] = [
  { id: 'morning', label: 'Breakfast', short: '7 to 10', from: 420, to: 600 },
  { id: 'midday', label: 'Midday', short: '11 to 3', from: 660, to: 900 },
  { id: 'evening', label: 'After work', short: '4 to 7', from: 960, to: 1140 },
];
