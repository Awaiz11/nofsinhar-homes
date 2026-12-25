'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { day, opening, useDay } from '@/lib/day';
import { PLACES, type Listing } from '@/lib/homes';
import { isLit, TIMES, within } from '@/lib/sunlight';
import { Clock, DayPick, Play } from './bits';
import MapFrame from './MapFrame';
import SunStrip from './SunStrip';

export default function Hero({ homes, today }: { homes: Listing[]; today: string }) {
  const go = useRouter(), [place, setPlace] = useState(''), [deal, setDeal] = useState(''), [at, setAt] = useState(''), [dark, setDark] = useState(false), id = useDay((d) => d.id), lit = useDay((d) => homes.filter((h) => isLit(h.sun[d.id].living ?? [], d.min)).length), moved = useDay((d) => d.moved), once = useRef(false);
  const found = useMemo(() => homes.filter((h) => (!place || h.placeId === place) && (!deal || h.deal === deal) && (!at || within(h.sun[id].living ?? [], ...slot(at)) >= 45)).length, [homes, place, deal, at, id]);
  useEffect(() => { day.init(today); }, [today]);
  const start = () => { if (once.current || day.get().moved) return; once.current = true; const o = opening(); setDark(o.dark); if (matchMedia('(prefers-reduced-motion: reduce)').matches) day.set({ min: o.min }); else day.sweep(o.min); };
  const show = () => { const q = new URLSearchParams(); if (place) q.set('in', place); if (deal) q.set('deal', deal); if (at) q.set('sun', at); go.push('/homes' + (q.size ? '?' + q : '')); };
  return (
    <section className="hero dark" aria-label="Find a home by its sun">
      <MapFrame homes={homes} today={today} label="Malta and Gozo in the light of the chosen hour" onReady={start} onArea={(p) => p && go.push(`/homes?in=${p}`)} pad={(w, h) => (w > 900 ? { l: w * 0.3, r: w * 0.045, t: 70, b: 210 } : { l: 10, r: 10, t: 66, b: 10 })} look={{ az: 14, pitch: 38 }} />
      <div className="say">
        <h1>Homes in Malta, by the sun they get</h1>
        <p>Every home here comes as a 3D plan you can stand inside, at any hour of the year. Drag the sun and see which rooms it reaches.</p>
        <form className="find" onSubmit={(e) => { e.preventDefault(); show(); }}>
          <label><span>Where</span><select value={place} onChange={(e) => setPlace(e.target.value)}><option value="">Malta and Gozo</option>{PLACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label><span>Rent or buy</span><select value={deal} onChange={(e) => setDeal(e.target.value)}><option value="">Either</option><option value="rent">To rent</option><option value="sale">For sale</option></select></label>
          <label><span>Sun in the living room</span><select value={at} onChange={(e) => setAt(e.target.value)}><option value="">Any time</option>{TIMES.map((t) => <option key={t.id} value={t.id}>{t.label}, {t.short}</option>)}</select></label>
          <button type="submit">{found === 0 ? 'Show all homes' : `Show ${found} ${found === 1 ? 'home' : 'homes'}`}</button>
        </form>
      </div>
      <div className="strip-wrap">
        <div className="clockrow"><div className="clock" style={{ alignItems: 'center' }}><Clock /><Play /></div><DayPick plain /></div>
        <SunStrip today={today} />
        <p className="tally num"><strong>{lit} of {homes.length}</strong>{dark && !moved ? 'living rooms in the sun at ten in the morning. It is dark in Malta now.' : 'living rooms in the sun at this hour'}</p>
      </div>
    </section>
  );
}
const slot = (id: string): [number, number] => { const t = TIMES.find((x) => x.id === id)!; return [t.from, t.to]; };
