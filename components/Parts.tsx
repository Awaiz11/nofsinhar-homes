'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useDay } from '@/lib/day';
import { beds, price, type Listing } from '@/lib/homes';
import { TIMES, total, within } from '@/lib/sunlight';
import { clock } from '@/lib/sun';
import { DAYS, Pic, SunBar } from './bits';

/** four homes for the hours somebody is really at home */
export function When({ homes, today }: { homes: Listing[]; today: string }) {
  const [i, set] = useState(0), id = useDay((d) => d.id), t = TIMES[i], long = DAYS.find((x) => x.id === id)!.long, got = (h: Listing) => h.sun[id].living ?? [];
  const l = [...homes].filter((h) => h.status === 'open').sort((a, b) => within(got(b), t.from, t.to) - within(got(a), t.from, t.to) || total(got(b)) - total(got(a))).filter((h) => within(got(h), t.from, t.to) >= 30), pick: Listing[] = []; for (const h of l) if (pick.length < 4 && !pick.some((p) => p.placeId === h.placeId)) pick.push(h); for (const h of l) if (pick.length < 4 && !pick.includes(h)) pick.push(h);
  return (<section className="part wrap"><header><h2>When are you at home?</h2><p className="lede">Sun at the wrong hour is only heat. Choose the part of the day you spend there.</p></header>
    <div className="when" role="tablist" aria-label="Part of the day">{TIMES.map((x, k) => <button key={x.id} type="button" role="tab" aria-selected={i === k} onClick={() => set(k)}>{x.label}</button>)}</div>
    {pick.length ? <div className="cards">{pick.map((h) => <Link key={h.slug} className="card" href={'/homes/' + h.slug}><Pic slug={h.like ?? h.slug} today={today} at={(t.from + t.to) / 2} /><h3>{h.name} <span>{h.place}</span></h3><p><strong className="num">{price(h)}</strong><br />{beds(h.beds)}, {h.m2} m²</p><SunBar spans={got(h)} today={today} /><p className="dim num" style={{ fontSize: 15 }}>{got(h).map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(', ')}</p></Link>)}</div> : <p className="lede">No living room gets sun at that hour {long}. Choose March or June on the strip above and look again.</p>}
  </section>);
}
/** one room through one winter day */
export function OneRoom({ home }: { home: Listing }) {
  const [k, set] = useState(3), seen = useRef<HTMLDivElement>(null), [near, setNear] = useState(false), m = 420 + 60 * k;
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); o.disconnect(); } }, { rootMargin: '600px' }); o.observe(seen.current!); return () => o.disconnect(); }, []);
  return (<section className="part"><div className="room wrap" ref={seen}>
    <div className="shot">{Array.from({ length: 12 }, (_, i) => (near || i === 3) && <img key={i} src={`/stills/day-${i}.webp`} alt={i === k ? `Living room of ${home.name} at ${clock(m)}` : ''} loading={near ? 'eager' : 'lazy'} width={1600} height={900} style={{ opacity: i === k ? 1 : 0, transition: 'opacity .28s', zIndex: i === k ? 1 : 0 }} />)}</div>
    <div className="under"><div><h2 style={{ fontSize: 'clamp(25px,2.6vw,36px)' }}>One living room on 21 December</h2></div><div><input type="range" className="hours-range" min={0} max={11} step={1} value={k} onChange={(e) => set(+e.target.value)} aria-label="Hour" aria-valuetext={clock(m)} /><p style={{ marginTop: 14 }}><strong className="num" style={{ fontSize: 24, letterSpacing: '-.02em' }}>{clock(m)}</strong> <span className="dim">in {home.name}, {home.place}. The light is worked out from the windows, the walls and the houses across the road.</span> <Link className="link" href={'/homes/' + home.slug}>Stand in this room</Link></p></div></div>
  </div></section>);
}
