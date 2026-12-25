'use client';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { createHome } from '@/app/actions';
import { day, useDay } from '@/lib/day';
import { PLACES, facing } from '@/lib/homes';
import { openMasks } from '@/lib/opensky';
import PLANS from '@/lib/plans.json';
import { spans, total } from '@/lib/sunlight';
import { Clock, DAYS, DayPick, Pic, Play, dateOf } from './bits';
import SunStrip from './SunStrip';

const NAMES: Record<string, string> = { studio: 'Studio', onebed: 'One bedroom, front to back', twobed: 'Two bedrooms', corner: 'Three bedrooms on a corner', penthouse: 'Penthouse', seafront: 'Two bedrooms, wide front', oldhouse: 'Townhouse floor', farmhouse: 'Farmhouse' };
export default function NewHome({ today }: { today: string }) {
  const [plan, setPlan] = useState('twobed'), [az, setAz] = useState(180), [deal, setDeal] = useState('rent'), [floor, setFloor] = useState(2), [err, act, busy] = useActionState(createHome, null), id = useDay((d) => d.id), dial = useRef<SVGSVGElement>(null), p = (PLANS as any)[plan];
  useEffect(() => { day.init(today); }, [today]);
  const rows = useMemo(() => { const m = openMasks(p, az, floor), d = dateOf(id, today); return [['living', 'Living room'], ['bed', 'Bedroom'], ['deck:' + p.decks[0][0], 'Outside']].filter(([k]) => m[k]).map(([k, label]) => ({ id: k, label, spans: spans(m[k], d, k.startsWith('deck') ? 1 : undefined) })); }, [p, az, floor, id, today]);
  const turn = (e: React.PointerEvent) => { const r = dial.current!.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; setAz((Math.round((Math.atan2(x, -y) * 180) / Math.PI / 5) * 5 + 360) % 360); }, a = (az * Math.PI) / 180, px = 110 + Math.sin(a) * 78, py = 110 - Math.cos(a) * 78;
  return (
    <div className="new">
      <form action={act}>
        <input type="hidden" name="faces" value={az} />
        <fieldset className="field"><legend style={{ marginBottom: 10 }}>Closest plan</legend><div className="plans">{Object.keys(PLANS).map((k) => <label key={k}><input type="radio" name="plan" value={k} checked={plan === k} onChange={() => setPlan(k)} /><Pic slug={(PLANS as any)[k].like} today={today} at={720} /><span>{NAMES[k]}</span></label>)}</div></fieldset>
        <div className="row2"><label className="field"><span>Name of the home</span><input name="name" required maxLength={28} placeholder="Xemx" /></label><label className="field"><span>Place</span><select name="place" defaultValue="sliema">{PLACES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
        <div className="row2"><label className="field"><span>Rent or sale</span><select name="deal" value={deal} onChange={(e) => setDeal(e.target.value)}><option value="rent">To rent</option><option value="sale">For sale</option></select></label><label className="field"><span>{deal === 'rent' ? 'Rent a month, in euro' : 'Price, in euro'}</span><input name="price" key={deal} inputMode="numeric" pattern="[0-9]*" required defaultValue={deal === 'rent' ? 1400 : 420000} /></label></div>
        <div className="row2"><label className="field"><span>Floor</span><select name="floor" value={floor} onChange={(e) => setFloor(+e.target.value)}>{['Ground', 'First', 'Second', 'Third', 'Fourth', 'Fifth'].map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label><label className="field"><span>Floors in the building</span><input name="floors" type="number" min={floor + 1} max={12} defaultValue={6} /></label></div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'Adding' : 'Add this home'}</button>
      </form>
      <div className="live">
        <h2 style={{ fontSize: 30 }}>Which way does the front face?</h2><p className="dim" style={{ marginTop: 8 }}>Turn the arrow. The bars show the sun this home would get on an open street.</p>
        <div style={{ display: 'flex', gap: 30, alignItems: 'center', margin: '18px 0 10px', flexWrap: 'wrap' }}>
          <svg ref={dial} className="dial" viewBox="0 0 220 220" role="slider" tabIndex={0} aria-label="Direction the front faces" aria-valuemin={0} aria-valuemax={355} aria-valuenow={az} aria-valuetext={facing(az)} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); turn(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) turn(e); }} onKeyDown={(e) => { const d: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 45, PageDown: -45 }; if (d[e.key]) { e.preventDefault(); setAz((v) => (v + d[e.key] + 360) % 360); } }}>
            <circle cx="110" cy="110" r="84" fill="none" stroke="#c6d2de" strokeWidth="1.5" />{Array.from({ length: 24 }, (_, i) => <line key={i} x1="110" y1="26" x2="110" y2={i % 6 ? 31 : 37} stroke="#8fa0b3" strokeWidth="1.5" transform={`rotate(${i * 15} 110 110)`} />)}{[['N', 110, 16], ['E', 207, 115], ['S', 110, 214], ['W', 13, 115]].map(([t, x, y]) => <text key={t} x={x} y={y} textAnchor="middle">{t}</text>)}
            <g transform={`rotate(${az} 110 110)`}><rect x="84" y="88" width="52" height="62" fill="none" stroke="#1b2a41" strokeWidth="6" /><path d="M96 88h28" stroke="#fff" strokeWidth="8" /><path d="M110 86V46" stroke="#1b2a41" strokeWidth="2.5" /></g><circle cx={px} cy={py} r="13" fill="#1b2a41" />
          </svg>
          <p style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.02em', lineHeight: 1.2 }}>Faces {facing(az)}<br /><span className="dim num" style={{ fontSize: 17, fontWeight: 400, letterSpacing: 0 }}>{Math.round((total(rows[0]?.spans ?? []) / 60) * 10) / 10} hours in the living room, {DAYS.find((x) => x.id === id)!.long}</span></p>
        </div>
        <div className="sheet" style={{ paddingInline: 0 }}><header><div className="clock" style={{ alignItems: 'center' }}><Clock /><Play /></div><DayPick /></header><div className="body" style={{ gridTemplateColumns: '92px minmax(0,1fr)' }}><div className="names">{rows.map((r) => <span key={r.id}>{r.label}</span>)}</div><SunStrip today={today} rows={rows} /></div></div>
      </div>
    </div>
  );
}
