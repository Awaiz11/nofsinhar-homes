'use client';
import { useEffect, useMemo, useRef } from 'react';
import { day, useDay } from '@/lib/day';
import { facing } from '@/lib/homes';
import { clock, daylight, maltaTime, sunAt } from '@/lib/sun';
import type { Span } from '@/lib/sunlight';
import { A0, A1, HOURS, dateOf, pct } from './bits';

const tall = (el: number) => Math.max(0, Math.min(1, el / 84)) * 100;
export type Row = { id: string; label: string; spans: Span[] };
/** Drag the sun. The curve is how high it stands; the rows below, when there are any, are the rooms it reaches. */
export default function SunStrip({ today, rows }: { today: string; rows?: Row[] }) {
  const id = useDay((d) => d.id), date = dateOf(id, today), plot = useRef<HTMLDivElement>(null), ball = useRef<HTMLDivElement>(null);
  const { rise, set, curve, at10 } = useMemo(() => { const d = daylight(date), P: string[] = []; for (let i = 0; i <= 48; i++) { const t = d.rise + ((d.set - d.rise) * i) / 48; P.push(`${t.toFixed(1)} ${(100 - tall(sunAt(maltaTime(date, t)).el)).toFixed(2)}`); } return { ...d, curve: `M${d.rise.toFixed(1)} 100L${P.join('L')}L${d.set.toFixed(1)} 100Z`, at10: tall(sunAt(maltaTime(date, 600)).el) }; }, [date]);
  useEffect(() => {
    const f = () => { const { min } = day.get(), s = sunAt(maltaTime(date, min)), p = plot.current, b = ball.current; if (!p || !b) return; p.style.setProperty('--now', pct(min) + '%'); b.style.left = pct(min) + '%'; b.style.bottom = tall(s.el) + '%'; b.dataset.down = String(s.el < -0.3); b.setAttribute('aria-valuenow', String(Math.round(min))); b.setAttribute('aria-valuetext', `${clock(min)}, ${s.el < -0.3 ? 'sun below the horizon' : `sun ${Math.round(s.el)} degrees up in the ${facing(s.az)}`}`); };
    f(); return day.on(f);
  }, [date]);
  const drag = (e: React.PointerEvent) => { const r = plot.current!.getBoundingClientRect(); day.move(A0 + ((e.clientX - r.left) / r.width) * (A1 - A0)); };
  const down = (e: React.PointerEvent) => { if (e.button > 0) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag(e); };
  const move = (e: React.PointerEvent) => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) drag(e); };
  const key = (e: React.KeyboardEvent) => { const m = day.get().min, t: Record<string, number> = { ArrowRight: m + 5, ArrowUp: m + 5, ArrowLeft: m - 5, ArrowDown: m - 5, PageUp: m + 60, PageDown: m - 60, Home: rise, End: set }; if (e.key in t) { e.preventDefault(); day.move(t[e.key]); } };
  return (
    <div className="strip" style={{ '--rise': pct(rise) + '%', '--set': pct(set) + '%' } as React.CSSProperties}>
      <div ref={plot} className="strip-plot" onPointerDown={down} onPointerMove={move} style={{ '--now': pct(600) + '%' } as React.CSSProperties}>
        <div className="grid" aria-hidden="true">{HOURS.slice(0, -1).map((h) => <i key={h} style={{ left: pct(h * 60) + '%' }} />)}</div>
        <div className="sky"><svg viewBox={`${A0} 0 ${A1 - A0} 100`} preserveAspectRatio="none" aria-hidden="true"><path d={curve} /></svg></div>
        {rows && <div className="rows">{rows.map((r) => <div key={r.id} className="row" role="img" aria-label={`${r.label}: ${r.spans.length ? 'sun ' + r.spans.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(' and ') : 'no direct sun'}`}>{r.spans.map(([a, b]) => <b key={a} style={{ left: pct(a) + '%', width: pct(b) - pct(a) + '%' }} />)}</div>)}</div>}
        <div className="hours" aria-hidden="true">{HOURS.map((h) => <span key={h} style={{ left: pct(h * 60) + '%', ...(h === 21 ? { transform: 'translateX(-100%)' } : {}) }}>{String(h).padStart(2, '0')}:00</span>)}</div>
        <div className="nowline" aria-hidden="true" />
        <div className="skyover" style={{ position: 'absolute', inset: '0 0 auto', height: 'var(--skyh, 84px)' }}><div ref={ball} className="sunball" role="slider" tabIndex={0} aria-label="Hour of the day" aria-valuemin={A0} aria-valuemax={A1} aria-valuenow={600} onKeyDown={key} style={{ left: pct(600) + '%', bottom: at10 + '%', marginBottom: -17 }} /></div>
      </div>
    </div>
  );
}
