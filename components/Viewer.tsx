'use client';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { day, useDay } from '@/lib/day';
import { floorName, type Listing } from '@/lib/homes';
import { isLit } from '@/lib/sunlight';
import { maltaTime, sunAt } from '@/lib/sun';
import type { FlatView } from '@/scene/flat';
import type { MapView } from '@/scene/map';
import { dateOf, shotOf } from './bits';
import { near } from './MapFrame';

export type Mode = 'plan' | 'inside' | 'map';
export type ViewerHandle = { stand: (room: string) => void };
const SHORT: Record<string, string> = { 'Living, dining and kitchen': 'Living room', 'Living and dining': 'Living room', 'Living and sleeping': 'Main room', 'Kitchen and dining': 'Kitchen' };
export const short = (s: string) => SHORT[s] ?? s;
/** the plan in 3D, the rooms from inside, and the house on its street: three ways to look, one sun */
export default function Viewer({ home, today, ref }: { home: Listing; today: string; ref?: Ref<ViewerHandle> }) {
  const box = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null), flag = useRef<HTMLDivElement>(null), flat = useRef<FlatView | null>(null), map = useRef<MapView | null>(null), [ready, setReady] = useState(false), [mode, setMode] = useState<Mode>('plan'), [room, setRoom] = useState<string | null>(null), [bad, setBad] = useState(false), [hint, setHint] = useState(true), now = useRef<Mode>('plan'), slug = home.like ?? home.slug;
  const places = useMemo(() => [...home.rooms.filter((r) => home.stands.includes(r.id)).map((r) => ({ id: r.id, label: short(r.label), r: r.r, z: 1 })), ...home.decks.filter((d) => home.stands.includes(d.id)).map((d) => ({ id: d.id, label: d.label, r: d.r, z: 0.6 }))], [home]);
  const spans = (r: string) => home.sun[day.get().id][r] ?? home.sun[day.get().id]['deck:' + r] ?? [];
  const night = useDay((d) => sunAt(maltaTime(dateOf(d.id, today), d.min)).el < -2.5);

  useEffect(() => {
    let gone = false, off: (() => void) | undefined; const el = box.current!; setReady(false);
    import('@/scene/host').then(({ getFlat }) => {
      if (gone) return; const g = getFlat(); if (!g) { setBad(true); return; } const { stage, flat: f } = g; flat.current = f; stage.mount(el); f.inside = null; f.ring = true; f.plain = false; f.setZoom(1); stage.use(f); f.setTime(day.date(), day.get().min, true);
      const pads = () => { const s = el.clientWidth < 620; f.pad = s ? { l: 4, r: 4, t: 62, b: 58 } : { l: 20, r: 20, t: 34, b: 60 }; }; pads(); const ro = new ResizeObserver(pads); ro.observe(el); const stop = day.on(() => { const d = day.get(); f.setTime(day.date(), d.min); map.current?.setTime(day.date(), d.min); });
      f.onDraw = () => { const b = tags.current; if (!b || !f.ready) return; const vis = now.current === 'plan'; const comp = f.compass(); for (const n of Array.from(b.children) as HTMLElement[]) { const k = n.dataset; if (!vis) { n.style.visibility = 'hidden'; continue; } const q = k.dir ? comp.find((c) => c.n === k.dir)! : f.project(+k.x!, +k.y!, +k.z!); n.style.visibility = 'visible'; n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } };
      off = () => { stop(); ro.disconnect(); f.onDraw = null; stage.unmount(el); };
      const turn = home.n[0] !== undefined ? (slug.charCodeAt(0) % 2 ? 26 : -26) : 26; f.setLook({ az: turn, pitch: 50 }, true); f.load(slug).then(() => { if (gone) return; f.setLook({ az: turn - 38, pitch: 40 }, true); f.setLook({ az: turn, pitch: 50 }); setReady(true); stage.touch(); }, () => setBad(true));
    }, () => setBad(true));
    return () => { gone = true; off?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const go = (m: Mode, r?: string) => {
    const f = flat.current; if (!f) return; now.current = m; setMode(m); setHint(false);
    import('@/scene/host').then(async ({ stage, getMap }) => {
      const s = stage()!; const el = box.current!;
      if (m === 'map') { const g = getMap()!; map.current = g.map; setReady(false); await g.ready; if (now.current !== 'map') return; const M = g.map; M.onDraw = () => { const n = flag.current; if (!n) return; const q = M.project(home.x, home.y, home.z1); n.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; n.style.visibility = q.ok ? 'visible' : 'hidden'; }; M.hover = -1; M.home = { id: home.bid, area: home.area, z0: home.z0, z1: home.z1, lit: isLit(spans('living'), day.get().min) ? 1 : 0, x: home.x - home.n[0] * 4, y: home.y - home.n[1] * 4 }; M.pad = { l: 0, r: 0, t: 0, b: 40 }; M.setTime(day.date(), day.get().min, true); s.use(M); const n = near(home); M.jump({ ...n, dist: 2600, pitch: 42, az: n.az - 40 }); M.to(n); setReady(true); return; }
      s.use(f); setReady(true); if (m === 'inside') { const to = r ?? room ?? places[0].id; setRoom(to); f.enter(to); } else f.enter(null); void el;
    });
  };
  useImperativeHandle(ref, () => ({ stand: (r) => { if (places.some((p) => p.id === r)) { go('inside', r); box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } } }));

  // lit rooms, and the lit floor on the map
  useEffect(() => { const f = () => { const d = day.get(); box.current?.querySelectorAll<HTMLElement>('[data-room]').forEach((n) => { const v = String(isLit(spans(n.dataset.room!), d.min)); if (n.dataset.lit !== v) n.dataset.lit = v; }); if (map.current?.home) map.current.home.lit = isLit(spans('living'), d.min) ? 1 : 0; }; f(); return day.on(f); }, [home, mode, ready]);

  useEffect(() => {
    const el = box.current!; const at = new Map<number, { x: number; y: number }>(); let gap = 0, v = 0, t = 0, moved = 0;
    const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; el.setPointerCapture(e.pointerId); at.set(e.pointerId, { x: e.clientX, y: e.clientY }); v = 0; moved = 0; t = performance.now(); flat.current?.spin(0); if (at.size === 2) { const [a, b] = [...at.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); } };
    const move = (e: PointerEvent) => { const o = at.get(e.pointerId), f = flat.current; if (!o || !f) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; moved += Math.abs(dx); if (moved > 30) setHint(false); at.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (at.size === 2) { const [a, b] = [...at.values()], g = Math.hypot(a.x - b.x, a.y - b.y); if (now.current === 'map') map.current?.zoomAt(gap / g, null); else f.setZoom((f.zoom * g) / gap); gap = g; return; }
      if (now.current === 'map') { map.current?.turn(-dx * 0.25, e.pointerType === 'mouse' ? dy * 0.16 : 0); return; } const k = (e.pointerType === 'mouse' ? 0.32 : 0.42) * (now.current === 'inside' ? -1 : -1); f.turnBy(dx * k, e.pointerType === 'mouse' || now.current === 'inside' ? dy * 0.2 : 0); const q = performance.now(); v = v * 0.6 + ((dx * k * 1000) / Math.max(8, q - t)) * 0.4; t = q; };
    const up = (e: PointerEvent) => { if (at.size === 1 && performance.now() - t < 60 && now.current === 'plan') flat.current?.spin(Math.max(-260, Math.min(260, v))); at.delete(e.pointerId); };
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); const k = Math.exp(-e.deltaY * 0.01); if (now.current === 'map') map.current?.zoomAt(1 / k, null); else flat.current?.setZoom(flat.current.zoom * k); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false }); return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); };
  }, []);
  const key = (e: React.KeyboardEvent) => { if (e.target !== box.current) return; const f = flat.current, d: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }; if (!d[e.key] || !f) return; e.preventDefault(); if (mode === 'map') map.current?.turn(d[e.key][0], d[e.key][1]); else f.turnBy(...d[e.key]); };
  const zoom = (k: number) => { if (mode === 'map') map.current?.zoomAt(1 / k, null); else flat.current?.setZoom(flat.current.zoom * k); };
  const still = useDay((d) => shotOf(slug, dateOf(d.id, today), d.min));
  return (
    <div ref={box} className="viewer" data-ready={ready} data-night={night && mode === 'plan'} tabIndex={0} role="group" aria-label={`3D model of ${home.name}. Use the arrow keys to turn it.`} onKeyDown={key} style={night && !ready ? { background: '#141f33' } : undefined}>
      {!ready && <img className="still" src={still} alt={`Plan of ${home.name} seen from above`} fetchPriority="high" />}
      {mode === 'map' && <div className="pins"><div ref={flag} className="pin" style={{ visibility: 'hidden' }}><span><i data-room="living" />{home.name}, {floorName(home).toLowerCase()}</span></div></div>}
      <div ref={tags} className="tags" style={mode === 'plan' ? undefined : { display: 'none' }}>{['N', 'E', 'S', 'W'].map((d) => <span key={d} className="nesw" data-dir={d} style={{ visibility: 'hidden' }}><span>{d}</span></span>)}{places.map((p) => <button key={p.id} type="button" className="tag" data-x={(p.r[0] + p.r[2]) / 2} data-y={(p.r[1] + p.r[3]) / 2} data-z={p.z} style={{ visibility: 'hidden' }} onClick={() => go('inside', p.id)} aria-label={`Stand in the ${p.label.toLowerCase()}`}><span><i data-room={p.id} />{p.label}</span></button>)}</div>
      {!bad && <div className="seg modes" role="group" aria-label="Way of looking">{(['plan', 'inside', 'map'] as Mode[]).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => go(m)}>{{ plan: 'Plan', inside: 'Stand inside', map: 'On the street' }[m]}</button>)}</div>}
      {!bad && mode !== 'inside' && <div className="mapkeys"><button type="button" aria-label="Closer" onClick={() => zoom(1.25)}><svg viewBox="0 0 20 20"><path d="M10 3v14M3 10h14" /></svg></button><button type="button" aria-label="Further away" onClick={() => zoom(0.8)}><svg viewBox="0 0 20 20"><path d="M3 10h14" /></svg></button></div>}
      {mode === 'inside' && <div className="rooms" role="group" aria-label="Rooms">{places.map((p) => <button key={p.id} type="button" aria-pressed={room === p.id} onClick={() => go('inside', p.id)}><i data-room={p.id} />{p.label}</button>)}</div>}
      {ready && hint && mode === 'plan' && <p className="hint">Drag to turn. Pick a room to stand in it.</p>}
    </div>
  );
}
