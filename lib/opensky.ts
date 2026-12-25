import type { Masks } from './sunlight';
/** Sun through a plan's windows on an open street: no neighbours traced, a balcony above every floor, roofs eight degrees up. Used until a new home's real street has been traced. */
type Plan = { wins: [string, number, number][]; decks: [string, number][] };
const D = Math.PI / 180;
export function openMasks(p: Plan, faces: number, floor: number): Masks {
  const out: Record<string, number[]> = {}, sky = Math.max(4, 14 - floor * 2);
  const put = (id: string, f: (az: number, el: number) => number) => { const m = (out[id] ??= new Array(49 * 33).fill(0)); for (let a = 0; a < 49; a++) for (let e = 0; e < 33; e++) m[a * 33 + e] += f(60 + a * 5, e * 2.5); };
  for (const [room, turn, area] of p.wins) put(room, (az, el) => { const c = Math.cos((az - faces - turn) * D) * Math.cos(el * D); if (c <= 0.05 || el < sky) return 0; const prof = Math.atan(Math.tan(el * D) / Math.max(0.05, Math.cos((az - faces - turn) * D))) / D; return area * c * 0.9 * Math.min(1, Math.max(0, (turn === 0 || turn === 180 ? 62 - prof : 80 - prof) / 30)) * 25; });
  for (const [id, turn] of p.decks) put('deck:' + id, (az, el) => { const c = Math.cos((az - faces - turn) * D); return el < sky || c < 0.05 ? 0 : Math.min(1, c * 1.4) * Math.min(1, Math.max(0, (76 - el) / 30)) * 4 * 25; });
  return Object.fromEntries(Object.entries(out).map(([k, v]) => { const b = new Uint8Array(v.map((x) => Math.min(255, Math.round(x)))); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return [k, btoa(s)]; }));
}
