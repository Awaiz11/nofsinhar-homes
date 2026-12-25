/** Where the sun stands over Malta. Good to about a hundredth of a degree, which is a twentieth of the sun's own width. */
const D = Math.PI / 180;
export const LAT = 35.92, LON = 14.42;
export type Sun = { az: number; el: number };

export function sunAt(ms: number, lat = LAT, lon = LON): Sun {
  const d = ms / 864e5 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * D, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D, e = (23.439 - 0.00000036 * d) * D;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const h = ((18.697374558 + 24.06570982441908 * d) * 15 + lon) * D - ra, p = lat * D;
  const s = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(h);
  let el = Math.asin(s) / D;
  const az = Math.atan2(-Math.sin(h) * Math.cos(dec), Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.cos(h) * Math.sin(p)) / D;
  if (el > -1.5) el += 0.0167 / Math.tan((el + 10.3 / (el + 5.11)) * D);
  return { az: (az + 360) % 360, el };
}

/** Malta keeps Central European time: one hour ahead of UTC, two from the last Sunday of March to the last Sunday of October. */
export function maltaOffset(ms: number): number {
  const y = new Date(ms).getUTCFullYear();
  const last = (m: number) => { const t = Date.UTC(y, m + 1, 0, 1); return t - new Date(t).getUTCDay() * 864e5; };
  return ms >= last(2) && ms < last(9) ? 120 : 60;
}
/** date is YYYY-MM-DD, min is minutes after midnight on a Malta clock */
export function maltaTime(date: string, min: number): number {
  const u = Date.parse(date + 'T00:00:00Z') + min * 6e4;
  return u - maltaOffset(u - 36e5) * 6e4;
}
export function maltaNow(ms = Date.now()): { date: string; min: number } {
  const t = new Date(ms + maltaOffset(ms) * 6e4);
  return { date: t.toISOString().slice(0, 10), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
}
export const clock = (min: number) => { const m = Math.max(0, Math.min(1439, Math.round(min))); return `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** first and last light of the disc, in Malta minutes */
export function daylight(date: string): { rise: number; set: number; noon: number; top: number } {
  const el = (m: number) => sunAt(maltaTime(date, m)).el;
  let noon = 720, top = -90;
  for (let m = 660; m <= 840; m += 2) { const e = el(m); if (e > top) { top = e; noon = m; } }
  const edge = (a: number, b: number) => { for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (el(m) > -0.27) b = m; else a = m; } return b; };
  return { rise: edge(180, noon), set: edge(1380, noon), noon, top };
}
/** unit vector towards the sun: x east, y north, z up */
export const toward = (s: Sun): [number, number, number] => [Math.sin(s.az * D) * Math.cos(s.el * D), Math.cos(s.az * D) * Math.cos(s.el * D), Math.sin(s.el * D)];
