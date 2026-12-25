'use client';
import { useSyncExternalStore } from 'react';
import { FIXED, type DayId } from './sunlight';
import { daylight, maltaNow, maltaTime, sunAt } from './sun';

/** the hour and the day the whole site is looking at. Lives outside React so that dragging the sun never re-renders a page. */
export type Day = { id: DayId; min: number; playing: boolean; moved: boolean };
let state: Day = { id: 'today', min: 600, playing: false, moved: false }, today = '2026-12-25', raf = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const day = {
  get: () => state,
  today: () => today,
  date: (id: DayId = state.id) => (id === 'today' ? today : FIXED[id]),
  on(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  set(p: Partial<Day>) { const n = { ...state, ...p }; if (n.min !== undefined) n.min = Math.min(1260, Math.max(300, n.min)); if (n.id === state.id && n.min === state.min && n.playing === state.playing && n.moved === state.moved) return; state = n; emit(); },
  /** drag or key press: the visitor now owns the sun */
  move(min: number) { stop(); day.set({ min, moved: true, playing: false }); },
  init(t: string) { today = t; },
  sun: () => sunAt(maltaTime(day.date(), state.min)),
  /** run the day from sunrise to dusk */
  play() {
    if (state.playing) { stop(); day.set({ playing: false }); return; } const d = daylight(day.date()); let m = state.min >= d.set + 10 || state.min < d.rise - 40 ? d.rise - 10 : state.min, last = performance.now(); day.set({ playing: true, moved: true, min: m });
    const f = (t: number) => { m += ((t - last) / 1000) * 62; last = t; if (m >= d.set + 25) { day.set({ min: d.set + 25, playing: false }); return; } day.set({ min: m }); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
  },
  /** the opening: the sun comes up and stops at the hour it is in Malta now */
  sweep(to: number, ms = 2600) { stop(); const from = daylight(day.date()).rise - 18, t0 = performance.now(); day.set({ min: from }); const f = (t: number) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); if (state.moved) return; day.set({ min: from + (to - from) * e }); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); },
};
function stop() { cancelAnimationFrame(raf); raf = 0; }
/** what time to open on: now, or ten in the morning if it is dark in Malta */
export function opening(): { min: number; dark: boolean } { const n = maltaNow(), dark = sunAt(Date.now()).el < 3; return { min: dark ? 600 : Math.min(1260, Math.max(300, n.min)), dark }; }
const START: Day = state;
export const useDay = <T,>(pick: (d: Day) => T): T => useSyncExternalStore(day.on, () => pick(state), () => pick(START));

/** homes put aside to compare, kept in this browser only */
let kept: string[] = [], read = false; const ksubs = new Set<() => void>(); const NONE: string[] = [];
const load = () => { if (read || typeof window === 'undefined') return kept; read = true; try { const v = JSON.parse(localStorage.getItem('nof:kept') ?? '[]'); if (Array.isArray(v)) kept = v.filter((x) => typeof x === 'string').slice(0, 3); } catch { /* private mode */ } return kept; };
export const keep = {
  toggle(slug: string): 'added' | 'removed' | 'full' { load(); let r: 'added' | 'removed' | 'full' = 'added'; if (kept.includes(slug)) { kept = kept.filter((x) => x !== slug); r = 'removed'; } else if (kept.length >= 3) return 'full'; else kept = [...kept, slug]; try { localStorage.setItem('nof:kept', JSON.stringify(kept)); } catch { /* private mode */ } ksubs.forEach((f) => f()); return r; },
};
export const useKept = () => useSyncExternalStore((f) => { ksubs.add(f); return () => { ksubs.delete(f); }; }, load, () => NONE);
