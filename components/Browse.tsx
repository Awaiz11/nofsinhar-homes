'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { day, useDay } from '@/lib/day';
import { PLACES, beds, facing, money, price, type Listing } from '@/lib/homes';
import { TIMES, total, within } from '@/lib/sunlight';
import { Clock, DAYS, DaySelect, HOURS, Keep, Pic, Play, SunBar, pct } from './bits';
import MapFrame from './MapFrame';
import SunStrip from './SunStrip';

const RENTS = [800, 1200, 1600, 2000, 2500], SALES = [400000, 500000, 700000];
const SORT = { sun: 'Most sun first', low: 'Lowest price', high: 'Highest price', big: 'Largest first' } as const;
export default function Browse({ homes, today }: { homes: Listing[]; today: string }) {
  const url = useSearchParams(), [q, setQ] = useState(() => new URLSearchParams(url.toString())), id = useDay((d) => d.id), [show, setShow] = useState<'list' | 'map'>('list'), [picked, setPicked] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), list = useRef<HTMLDivElement>(null);
  const f = { in: q.get('in') ?? '', deal: q.get('deal') ?? '', beds: q.get('beds') ?? '', max: q.get('max') ?? '', sun: q.get('sun') ?? '', sea: q.get('sea') === '1', sort: (q.get('sort') ?? 'sun') as keyof typeof SORT };
  const set = useCallback((p: Record<string, string | null>) => { const n = new URLSearchParams(window.location.search); for (const k in p) { if (p[k]) n.set(k, p[k]!); else n.delete(k); } setQ(n); window.history.replaceState(null, '', '/homes' + (n.size ? '?' + n : '')); }, []);
  useEffect(() => { setQ((was) => (was.toString() === url.toString() ? was : new URLSearchParams(url.toString()))); }, [url]);
  useEffect(() => { day.init(today); }, [today]);
  const slot = TIMES.find((t) => t.id === f.sun), key = q.toString();
  const found = useMemo(() => {
    const got = (h: Listing) => h.sun[id].living ?? [], score = (h: Listing) => (slot ? within(got(h), slot.from, slot.to) * 10 : 0) + total(got(h));
    const l = homes.filter((h) => (!f.in || h.placeId === f.in) && (!f.deal || h.deal === f.deal) && (!f.beds || (f.beds === '3' ? h.beds >= 3 : h.beds === +f.beds)) && (!f.max || h.price <= +f.max) && (!f.sea || h.sea) && (!slot || within(got(h), slot.from, slot.to) >= 45));
    return l.sort(f.sort === 'low' ? (a, b) => a.price - b.price : f.sort === 'high' ? (a, b) => b.price - a.price : f.sort === 'big' ? (a, b) => b.m2 - a.m2 : (a, b) => score(b) - score(a));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homes, id, key]);
  // the line that says now runs through every bar of the list
  useEffect(() => { const g = () => list.current?.style.setProperty('--now', pct(day.get().min) + '%'); g(); return day.on(g); }, []);
  const sel = homes.find((h) => h.slug === picked), mapped = found.length ? found : homes;
  const pick = (slug: string) => { setPicked(slug); const n = document.getElementById('h-' + slug); if (n && show === 'list' && window.innerWidth > 900) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  const when = DAYS.find((x) => x.id === id)!.long, prices = f.deal === 'sale' ? SALES : f.deal === 'rent' ? RENTS : [];
  return (
    <div className="browse" data-show={show} data-peek={!!sel}>
      <div className="side">
        <h1 className="vh">Homes in Malta and Gozo</h1>
        <div className="filters">
          <div className="line">
            <select className="pick" aria-label="Where" value={f.in} onChange={(e) => { setPicked(null); set({ in: e.target.value }); }}><option value="">Malta and Gozo</option>{PLACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <select className="pick" aria-label="Rent or buy" value={f.deal} onChange={(e) => set({ deal: e.target.value, max: null })}><option value="">Rent or buy</option><option value="rent">To rent</option><option value="sale">For sale</option></select>
            <select className="pick" aria-label="Bedrooms" value={f.beds} onChange={(e) => set({ beds: e.target.value })}><option value="">Any size</option><option value="0">Studio</option><option value="1">1 bedroom</option><option value="2">2 bedrooms</option><option value="3">3 or more</option></select>
            {prices.length > 0 && <select className="pick" aria-label="Highest price" value={f.max} onChange={(e) => set({ max: e.target.value })}><option value="">Any price</option>{prices.map((n) => <option key={n} value={n}>Up to {money(n)}</option>)}</select>}
          </div>
          <div className="line ticks" role="group" aria-label="Sun in the living room, and the view">{TIMES.map((t) => <button key={t.id} type="button" className="tick" aria-pressed={f.sun === t.id} onClick={() => { const on = f.sun !== t.id; set({ sun: on ? t.id : null }); if (on) day.move((t.from + t.to) / 2); }}><i />{t.label}</button>)}<button type="button" className="tick" aria-pressed={f.sea} onClick={() => set({ sea: f.sea ? null : '1' })}>Sea view</button></div>
        </div>
        <div className="result"><p aria-live="polite"><strong>{found.length} {found.length === 1 ? 'home' : 'homes'}</strong><span className="dim">, sun in the living room {when}</span></p><select aria-label="Sort" value={f.sort} onChange={(e) => set({ sort: e.target.value === 'sun' ? null : e.target.value })}>{Object.entries(SORT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="axis num" aria-hidden="true">{HOURS.map((h) => <span key={h} style={{ left: pct(h * 60) + '%', ...(h === 21 ? { transform: 'translateX(-100%)' } : {}) }}>{h}</span>)}</div>
        <div className="list" ref={list}>
          {found.map((h, i) => (
            <article key={h.slug} id={'h-' + h.slug} className="hit" data-on={h.slug === picked} onPointerEnter={() => setOver(h.slug)} onPointerLeave={() => setOver(null)}>
              <Link href={'/homes/' + h.slug}><Pic slug={h.like ?? h.slug} today={today} eager={i < 4} /><div className="txt"><h2>{h.name} <span>{h.place}</span></h2><p className="p num">{price(h)}</p><p className="f">{beds(h.beds)}, {h.m2} m², faces {facing(h.faces)}{h.sea ? ', sea view' : ''}</p>{h.status === 'reserved' && <p className="f"><span className="status">Reserved</span></p>}</div></Link>
              <Keep slug={h.slug} name={h.name} />
              <SunBar spans={h.sun[id].living ?? []} today={today} now />
            </article>))}
          {!found.length && <div className="none"><h2>{slot ? `No living room gets that sun ${when}` : 'No home fits all of that'}</h2><p className="dim">{slot ? 'Try another day of the year, or take the hour off.' : 'Take one filter off and look again.'}</p><button type="button" className="btn small" onClick={() => set({ in: null, deal: null, beds: null, max: null, sun: null, sea: null })}>Clear all filters</button></div>}
        </div>
      </div>
      <div className="right">
        <MapFrame free homes={mapped} today={today} area={f.in || null} picked={picked} over={over} onPick={pick} onArea={(p) => { setPicked(null); set({ in: p }); }} label="Map of the homes. Drag to move, scroll to zoom, hold Shift and drag to turn." pad={(w) => (w < 700 ? { l: 26, r: 26, t: 60, b: 60 } : { l: 118, r: 104, t: 60, b: 30 })} />
        {sel && <div className="peek"><Link href={'/homes/' + sel.slug}><Pic slug={sel.like ?? sel.slug} today={today} eager /><div><h2>{sel.name}</h2><p className="num"><strong>{price(sel)}</strong></p><p className="dim">{beds(sel.beds)}, {sel.m2} m²</p></div></Link><button type="button" className="x" aria-label="Close" onClick={() => setPicked(null)}><svg viewBox="0 0 14 14"><path d="m2 2 10 10M12 2 2 12" /></svg></button></div>}
        <div className="strip-wrap"><div className="clockrow"><div className="clock" style={{ alignItems: 'center', marginBottom: 10 }}><Clock /><Play /></div><DaySelect /></div><SunStrip today={today} /></div>
      </div>
      <button type="button" className="btn swap" onClick={() => { setShow(show === 'list' ? 'map' : 'list'); window.scrollTo(0, 0); }}>{show === 'list' ? 'Show the map' : 'Show the list'}</button>
    </div>
  );
}
