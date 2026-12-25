'use client';
import { useEffect, useRef } from 'react';
import { day, useDay } from '@/lib/day';
import { facing, floorName, price, type Listing } from '@/lib/homes';
import { total } from '@/lib/sunlight';
import { Clock, DAYS, DayPick, DaySelect, Keep, Play } from './bits';
import SunStrip, { type Row } from './SunStrip';
import Viewer, { short, type ViewerHandle } from './Viewer';

const hm = (m: number) => (m < 1 ? 'none' : m < 60 ? `${m} min` : `${(m / 60) | 0} h ${String(m % 60).padStart(2, '0')}`);
const ORDER = ['living', 'kitchen', 'bed', 'court'];
export default function HomeView({ home, today }: { home: Listing; today: string }) {
  const id = useDay((d) => d.id), view = useRef<ViewerHandle>(null), sun = home.sun[id];
  useEffect(() => { day.init(today); }, [today]);
  const rows: Row[] = [...home.rooms.filter((r) => ['living', 'kitchen', 'bed'].includes(r.kind) && (sun[r.id] || r.kind !== 'kitchen')).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map((r) => ({ id: r.id, label: short(r.label), spans: sun[r.id] ?? [] })), ...home.decks.map((d) => ({ id: d.id, label: d.label, spans: sun['deck:' + d.id] ?? [] }))];
  const long = DAYS.find((x) => x.id === id)!.long, out = home.decks.map((d) => d.label.toLowerCase());
  return (
    <div className="home">
      <div>
        <Viewer ref={view} home={home} today={today} />
        <section className="sheet wrap" aria-label="Sun in every room" style={{ maxWidth: 'none' }}>
          <header><div className="clock" style={{ alignItems: 'center' }}><Clock /><Play /></div><p className="dim">Sun in every room, {long}</p><DayPick /></header>
          <div className="body"><div className="clock side-clock"><Clock /><Play /></div><div className="side-day"><DaySelect /></div><div className="names">{rows.map((r) => home.stands.includes(r.id) ? <button key={r.id} type="button" title={`Stand in the ${r.label.toLowerCase()}`} onClick={() => view.current?.stand(r.id)}>{r.label}</button> : <span key={r.id}>{r.label}</span>)}</div><SunStrip today={today} rows={rows} /><div className="sums num">{rows.map((r) => <span key={r.id}>{hm(total(r.spans))}</span>)}</div></div>
        </section>
      </div>
      <aside className="facts">
        <div><h1>{home.name}</h1><p className="means">{home.place}{home.means ? `. The name is Maltese for ${home.means}.` : ''}</p></div>
        <p className="price num">{price(home)}</p>
        {home.status === 'reserved' && <p><span className="status">Reserved</span></p>}
        <p>{home.title}. {home.about}</p>
        <dl><dt>Size</dt><dd>{home.m2} m² inside, {home.out} m² outside</dd><dt>Bedrooms</dt><dd>{home.beds || 'Studio'}</dd><dt>Bathrooms</dt><dd>{home.baths}</dd><dt>Floor</dt><dd>{floorName(home)}{home.floors > 1 ? ` of ${home.floors}` : ''}, {home.lift ? 'lift' : 'no lift'}</dd><dt>Front faces</dt><dd>{facing(home.faces)}</dd><dt>Outside</dt><dd>{out.join(', ')}</dd></dl>
        <div className="acts"><a className="btn wide" href="#viewing">Book a viewing</a><Keep slug={home.slug} name={home.name} text /></div>
      </aside>
    </div>
  );
}
