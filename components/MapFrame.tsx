'use client';
import { useEffect, useRef, useState } from 'react';
import AREAS from '@/lib/areas.json';
import { day } from '@/lib/day';
import { PLACES, pinPrice, type AreaId, type Listing } from '@/lib/homes';
import { isLit, type DayId } from '@/lib/sunlight';
import type { MapView } from '@/scene/map';

/* where each name sits next to its dot in the wide view, in pixels, so that neighbours do not collide */
const OFF: Record<AreaId, [number, number]> = { sliema: [92, -58], stjulians: [44, -92], valletta: [112, -14], birgu: [118, 40], mdina: [-34, 46], marsaxlokk: [58, 60], mellieha: [-30, -64], victoria: [-10, -58], xlendi: [-52, -26] };
const OFFS: Record<AreaId, [number, number]> = { sliema: [34, -48], stjulians: [6, -78], valletta: [30, -12], birgu: [-14, 62], mdina: [-50, 40], marsaxlokk: [10, 40], mellieha: [-20, -46], victoria: [-10, -46], xlendi: [-16, 40] };
const VIEW: Partial<Record<AreaId, { az: number; pitch: number; dist: number }>> = { sliema: { az: 238, pitch: 38, dist: 2900 }, stjulians: { az: 212, pitch: 36, dist: 2700 }, valletta: { az: 236, pitch: 36, dist: 2700 }, birgu: { az: 196, pitch: 36, dist: 2700 }, mdina: { az: 12, pitch: 38, dist: 2500 }, marsaxlokk: { az: 330, pitch: 36, dist: 2300 }, mellieha: { az: 24, pitch: 38, dist: 2600 }, victoria: { az: 8, pitch: 38, dist: 2500 }, xlendi: { az: 52, pitch: 34, dist: 1900 } };
export type Pad = { l: number; r: number; t: number; b: number };
type Props = { homes: Listing[]; today: string; free?: boolean; area?: string | null; picked?: string | null; over?: string | null; onPick?: (slug: string) => void; onArea?: (placeId: string | null) => void; pad?: (w: number, h: number) => Pad; look?: { az: number; pitch: number }; onReady?: () => void; label: string };

export default function MapFrame({ homes, today, free = false, area = null, picked = null, over = null, onPick, onArea, pad, look = { az: 14, pitch: 37 }, onReady, label }: Props) {
  const box = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null), view = useRef<MapView | null>(null), [ready, setReady] = useState(false), [wide, setWide] = useState(true), [bad, setBad] = useState(false);
  const live = useRef({ homes, area, picked, pad, look, today }); live.current = { homes, area, picked, pad, look, today };
  const spans = (h: Listing, id: DayId) => h.sun[id]?.living ?? [];

  // put the canvas here and keep the labels on their places
  useEffect(() => {
    let off: (() => void) | undefined, gone = false; const el = box.current!;
    import('@/scene/host').then(async ({ getMap, ISLES }) => {
      if (gone) return; const g = getMap(); if (!g) { setBad(true); return; } const { stage, map } = g; view.current = map; stage.mount(el); map.home = null; map.hover = -1;
      const place = (cut: boolean) => { const L = live.current, w = el.clientWidth, h = el.clientHeight; map.pad = L.pad ? L.pad(w, h) : { l: 0, r: 0, t: 0, b: 0 }; const p = L.picked && L.homes.find((x) => x.slug === L.picked), a = L.area && PLACES.find((x) => x.id === L.area); const to = p ? near(p) : a ? wideOf(a.area, w / h) : map.fit(ISLES, L.look.az, L.look.pitch); if (cut) map.jump(to); else map.to(to); };
      stage.use(map); place(true); const ro = new ResizeObserver(() => { if (!map.active && !live.current.area && !live.current.picked) place(true); else { const L = live.current; map.pad = L.pad ? L.pad(el.clientWidth, el.clientHeight) : map.pad; stage.touch(); } }); ro.observe(el);
      const time = () => { const d = day.get(); map.setTime(day.date(), d.min); }; map.setTime(day.date(), day.get().min, true); const stop = day.on(time);
      let last = true; map.onDraw = () => {
        const far = map.look.dist > 9500, box_ = layer.current; if (far !== last) { last = far; setWide(far); } if (!box_) return; const d = day.get();
        for (const n of Array.from(box_.children) as HTMLElement[]) { const k = n.dataset; if (k.area) { const c = (AREAS as any)[k.area].c, q = map.project(c[0], c[1], 40); n.style.visibility = far && q.ok ? 'visible' : 'hidden'; n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; if (far) { const t = n.lastElementChild as HTMLElement, lw = t.offsetWidth, x = +k.ox!, left = q.x + (x < 0 ? x - lw : x + 4), dx = Math.max(10 - left, Math.min(0, el.clientWidth - 10 - left - lw)); t.style.setProperty('--dx', dx.toFixed(1) + 'px'); } } else if (k.slug) { const q = map.project(+k.x!, +k.y!, +k.z!); n.style.visibility = !far && q.ok ? 'visible' : 'hidden'; n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } }
        void d;
      };
      off = () => { stop(); ro.disconnect(); map.onDraw = null; stage.unmount(el); }; (el as any).place = place;
      g.ready.then(() => { if (gone) return; setReady(true); onReady?.(); stage.touch(); }, () => setBad(true));
    }, () => setBad(true));
    return () => { gone = true; off?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // which homes have sun at this minute
  useEffect(() => { const f = () => { const d = day.get(), b = layer.current; if (!b) return; for (const h of homes) { const v = String(isLit(spans(h, d.id), d.min)); b.querySelectorAll<HTMLElement>(`[data-dot="${h.slug}"]`).forEach((n) => { if (n.dataset.lit !== v) n.dataset.lit = v; }); } }; f(); return day.on(f); }, [homes, wide, ready]);

  // go where the page asks
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } (box.current as any)?.place?.(false); }, [area, picked]);
  useEffect(() => { const m = view.current; if (!m) return; const p = homes.find((h) => h.slug === picked), o = homes.find((h) => h.slug === over); m.home = p ? { id: p.bid, area: p.area, z0: p.z0, z1: p.z1, lit: 0 } : null; m.hover = o?.bid ?? -1; const f = () => { if (m.home && p) { const v = isLit(spans(p, day.get().id), day.get().min) ? 1 : 0; if (m.home.lit !== v) m.home.lit = v; } }; f(); m.target; (box.current as any)?.place && day.set({}); import('@/scene/host').then(({ stage }) => stage()?.touch()); return day.on(f); }, [picked, over, homes, ready]);

  // hands on the map
  useEffect(() => {
    const el = box.current!; if (!free) return; const at = new Map<number, { x: number; y: number }>(); let gap = 0, ang = 0, v = { x: 0, y: 0, t: 0 }, spin = false;
    const xy = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button,a')) return; el.setPointerCapture(e.pointerId); at.set(e.pointerId, xy(e)); spin = e.button === 2 || e.ctrlKey || e.shiftKey; v = { x: 0, y: 0, t: performance.now() }; if (at.size === 2) { const [a, b] = [...at.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); ang = Math.atan2(b.y - a.y, b.x - a.x); } };
    const move = (e: PointerEvent) => {
      const m = view.current, o = at.get(e.pointerId); if (!m || !o) return; const n = xy(e);
      if (at.size === 1) { if (spin) m.turn((n.x - o.x) * 0.28, (n.y - o.y) * 0.18); else { const a = m.ground(o.x, o.y), b = m.ground(n.x, n.y); if (a && b) { let dx = a[0] - b[0], dy = a[1] - b[1]; const c = m.look.dist * 0.25, l = Math.hypot(dx, dy); if (l > c) { dx *= c / l; dy *= c / l; } m.shift(dx, dy); const t = performance.now(), k = Math.max(8, t - v.t) / 1000; v = { x: v.x * 0.6 + (dx / k) * 0.4, y: v.y * 0.6 + (dy / k) * 0.4, t }; } } }
      at.set(e.pointerId, n);
      if (at.size === 2) { const [a, b] = [...at.values()], g = Math.hypot(a.x - b.x, a.y - b.y), h = Math.atan2(b.y - a.y, b.x - a.x); if (gap > 10) m.zoomAt(gap / g, m.ground((a.x + b.x) / 2, (a.y + b.y) / 2)); let q = h - ang; if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI; m.turn((-q * 180) / Math.PI, 0); gap = g; ang = h; }
    };
    const up = (e: PointerEvent) => { if (at.size === 1 && !spin && performance.now() - v.t < 60) view.current?.nudge(v.x, v.y); at.delete(e.pointerId); };
    const wheel = (e: WheelEvent) => { const m = view.current; if (!m) return; e.preventDefault(); const p = xy(e); m.zoomAt(Math.exp(Math.max(-90, Math.min(90, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? 0.01 : 0.0022)), m.ground(p.x, p.y)); };
    const twice = (e: MouseEvent) => { const m = view.current; if (!m || (e.target as HTMLElement).closest('button,a')) return; const p = xy(e); m.zoomAt(0.5, m.ground(p.x, p.y)); };
    const menu = (e: Event) => e.preventDefault();
    const key = (e: KeyboardEvent) => { const m = view.current; if (!m || e.target !== el) return; const s = m.look.dist * 0.08, a = (m.look.az * Math.PI) / 180, g = (r: number, f: number) => m.go({ x: m.target.x + Math.cos(a) * r + Math.sin(a) * f, y: m.target.y - Math.sin(a) * r + Math.cos(a) * f }); const k: Record<string, () => void> = { ArrowLeft: () => g(-s, 0), ArrowRight: () => g(s, 0), ArrowUp: () => g(0, s), ArrowDown: () => g(0, -s), '+': () => m.zoomAt(0.75, null), '=': () => m.zoomAt(0.75, null), '-': () => m.zoomAt(1.33, null) }; if (k[e.key]) { e.preventDefault(); k[e.key](); } };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('dblclick', twice); el.addEventListener('contextmenu', menu); el.addEventListener('keydown', key);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); el.removeEventListener('dblclick', twice); el.removeEventListener('contextmenu', menu); el.removeEventListener('keydown', key); };
  }, [free]);

  const by = (a: AreaId) => homes.filter((h) => h.area === a);
  return (
    <div ref={box} className="map" data-ready={ready} role="group" aria-label={label} tabIndex={free ? 0 : undefined} style={free ? undefined : { touchAction: 'auto' }}>
      {!free && <picture><source media="(max-width: 900px)" srcSet="/stills/malta-s.webp" /><img className="poster" src="/stills/malta.webp" alt={bad ? 'Malta and Gozo from above' : ''} fetchPriority="high" /></picture>}{free && bad && <img className="poster" src="/stills/malta.webp" alt="Malta and Gozo from above" />}
      <div ref={layer} className="pins">
        {PLACES.map((p) => { const l = by(p.area); if (!l.length) return null; return <AreaLabel key={p.id} area={p.area} name={p.name} homes={l} onClick={() => onArea?.(p.id)} />; })}
        {!wide && homes.map((h) => <button key={h.slug} type="button" className="pin" data-slug={h.slug} data-x={h.x} data-y={h.y} data-z={(h.z0 + h.z1) / 2} data-on={h.slug === picked || h.slug === over} onClick={() => onPick?.(h.slug)} aria-label={`${h.name}, ${pinPrice(h)}`} style={{ visibility: 'hidden' }}><span><i data-dot={h.slug} />{pinPrice(h)}</span></button>)}
      </div>
      {free && bad && <p className="nogl">This browser cannot draw the 3D map. The list, the plans and the sun work as usual.</p>}{free && !bad && <div className="mapkeys"><button type="button" aria-label="Closer" onClick={() => view.current?.zoomAt(0.6, null)}><svg viewBox="0 0 20 20"><path d="M10 3v14M3 10h14" /></svg></button><button type="button" aria-label="Further away" onClick={() => view.current?.zoomAt(1.66, null)}><svg viewBox="0 0 20 20"><path d="M3 10h14" /></svg></button><button type="button" aria-label="Turn the map" onClick={() => view.current?.turn(45, 0)}><svg viewBox="0 0 20 20"><path d="M16.5 10a6.5 6.5 0 1 1-2-4.7M16.8 2.2v3.6h-3.6" /></svg></button><button type="button" aria-label="Show all of Malta and Gozo" onClick={() => { onArea?.(null); (box.current as any)?.place?.(false); }}><svg viewBox="0 0 20 20"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" /></svg></button></div>}
      <p className="credit">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></p>
    </div>
  );
}
function AreaLabel({ area, name, homes, onClick }: { area: AreaId; name: string; homes: Listing[]; onClick: () => void }) {
  const [narrow, set] = useState(false); useEffect(() => { const m = matchMedia('(max-width: 900px)'), f = () => set(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const [x, y] = (narrow ? OFFS : OFF)[area];
  return (<button type="button" className="area" data-area={area} data-ox={x} onClick={onClick} style={{ visibility: 'hidden' }} aria-label={`${name}, ${homes.length} ${homes.length === 1 ? 'home' : 'homes'}`}><svg aria-hidden="true"><line x1="0" y1="0" x2={x} y2={y} /><circle r="3" /></svg><span style={{ left: x, top: y, transform: `translate(calc(${x < 0 ? '-100%' : '4px'} + var(--dx, 0px)), ${y < -20 ? '-86%' : y > 20 ? '-6px' : '-30%'})`, ...(x < 0 ? { textAlign: 'right' } : {}) }}><em>{name}</em><span style={x < 0 ? { justifyContent: 'flex-end' } : undefined}>{homes.map((h) => <i key={h.slug} data-dot={h.slug} />)}</span></span></button>);
}
/** the approach to one home: from in front of it, a little to the side */
export function near(h: Listing) { return { x: h.x, y: h.y, z: h.z, dist: 520, az: ((h.faces + 180 + 26) % 360), pitch: 27 }; }
function wideOf(a: AreaId, ratio: number) { const c = (AREAS as any)[a].c as [number, number], v = VIEW[a]!; return { x: c[0], y: c[1], z: 20, az: v.az, pitch: v.pitch, dist: v.dist * (ratio < 1 ? Math.min(1.7, 1.15 / ratio) : 1) }; }
