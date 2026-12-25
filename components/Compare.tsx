'use client';
import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { day, keep, useDay, useKept } from '@/lib/day';
import { beds, facing, floorName, money, price, type Listing } from '@/lib/homes';
import { FIXED, total, type Span } from '@/lib/sunlight';
import { Clock, DAYS, DayPick, Pic, Play, SunBar, pct } from './bits';
import SunStrip from './SunStrip';
void FIXED;
export default function Compare({ homes, today }: { homes: Listing[]; today: string }) {
  const kept = useKept(), id = useDay((d) => d.id), L = kept.map((s) => homes.find((h) => h.slug === s)).filter(Boolean) as Listing[];
  useEffect(() => { day.init(today); }, [today]);
  useEffect(() => { const g = () => document.getElementById('cmp')?.style.setProperty('--now', pct(day.get().min) + '%'); g(); return day.on(g); }, [L.length]);
  if (!L.length) return (<div className="none" style={{ paddingTop: 26 }}><p className="lede">Nothing to compare yet. Open the list and press the bookmark on up to three homes. They will line up here, room by room, on the same clock.</p><Link className="btn" href="/homes">Go to the list</Link></div>);
  const s = (h: Listing, k: string): Span[] => h.sun[id][k] ?? [], bedsOf = (h: Listing) => h.rooms.find((r) => r.kind === 'bed'), hm = (m: number) => `${(m / 60) | 0} h ${String(m % 60).padStart(2, '0')}`;
  const best = (f: (h: Listing) => number, low = false) => { const v = L.map(f), m = low ? Math.min(...v) : Math.max(...v); return (h: Listing) => L.length > 1 && f(h) === m && v.filter((x) => x === m).length < L.length; };
  const line = (lab: string, f: (h: Listing) => ReactNode, b?: (h: Listing) => boolean) => [<div key={lab} className="lab">{lab}</div>, ...L.map((h) => <div key={lab + h.slug} className={b?.(h) ? 'best' : undefined}>{f(h)}</div>)];
  const sun = (lab: string, get: (h: Listing) => Span[]) => line(lab, (h) => { const x = get(h); return <><SunBar spans={x} today={today} now /><span className="num dim" style={{ fontSize: 15 }}>{x.length ? hm(total(x)) : 'No direct sun'}</span></>; });
  const both = new Set(L.map((h) => h.deal)).size === 1, long = DAYS.find((x) => x.id === id)!.long;
  return (
    <>
      <div className="sheet" style={{ maxWidth: 860 }}><header><div className="clock" style={{ alignItems: 'center' }}><Clock /><Play /></div><p className="dim">Sun {long}</p><DayPick /></header><SunStrip today={today} /></div>
      <div className="cmp" id="cmp" style={{ '--n': L.length } as React.CSSProperties}>
        <div className="lab head" />{L.map((h) => <div key={h.slug} className="head"><Link href={'/homes/' + h.slug} className="card"><Pic slug={h.like ?? h.slug} today={today} eager alt={`Plan of ${h.name}`} /><h3>{h.name} <span>{h.place}</span></h3></Link><button type="button" className="link" style={{ marginTop: 6, fontSize: 15 }} onClick={() => keep.toggle(h.slug)}>Remove</button></div>)}
        {line('Price', (h) => <span className="num">{price(h)}</span>, both ? best((h) => h.price, true) : undefined)}
        {sun('Living room', (h) => s(h, 'living'))}
        {sun('Bedroom', (h) => (bedsOf(h) ? s(h, bedsOf(h)!.id) : s(h, 'living')))}
        {sun('Outside', (h) => s(h, 'deck:' + h.decks[0].id))}
        {line('Size inside', (h) => `${h.m2} m²`, best((h) => h.m2))}
        {line('Size outside', (h) => `${h.out} m²`, best((h) => h.out))}
        {line('Price per m²', (h) => <span className="num">{money(h.price / h.m2)}{h.deal === 'rent' ? ' a month' : ''}</span>, both ? best((h) => h.price / h.m2, true) : undefined)}
        {line('Bedrooms', (h) => beds(h.beds))}
        {line('Floor', (h) => `${floorName(h)}, ${h.lift ? 'lift' : 'no lift'}`)}
        {line('Front faces', (h) => facing(h.faces) + (h.sea ? ', sea view' : ''))}
        {line('Worth knowing', (h) => <span style={{ fontSize: 16 }}>{h.extras.slice(0, 3).join(', ') || 'No extras listed'}</span>)}
      </div>
    </>
  );
}
