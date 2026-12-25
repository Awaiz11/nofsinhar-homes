'use client';
import { useEffect, useRef, useState } from 'react';
import { day, keep, useDay, useKept } from '@/lib/day';
import { FIXED, type DayId, type Span } from '@/lib/sunlight';
import { clock, daylight, sunAt, maltaTime } from '@/lib/sun';

export const A0 = 300, A1 = 1260;
export const pct = (m: number) => ((Math.min(A1, Math.max(A0, m)) - A0) / (A1 - A0)) * 100;
export const dateOf = (id: DayId, today: string) => (id === 'today' ? today : FIXED[id]);
export const HOURS = [6, 9, 12, 15, 18, 21];

/** The name means noon. The dot of the i is the sun, and at noon it stands where a dot belongs. */
export function Logo() {
  const dot = useRef<SVGCircleElement>(null);
  useEffect(() => { const f = () => { const d = daylight(day.date()), k = (day.get().min - d.rise) / (d.set - d.rise), a = Math.PI * (1 - Math.min(1.12, Math.max(-0.12, k))), c = dot.current; if (!c) return; c.setAttribute('cx', String(15.5 + 21 * Math.cos(a))); c.setAttribute('cy', String(39 - 18 * Math.sin(a))); }; f(); return day.on(f); }, []);
  return (<span className="logo" aria-label="Nofsinhar" role="img"><span aria-hidden="true">Nofs</span><svg viewBox="0 0 31 100" aria-hidden="true"><rect x="9.6" y="36" width="11.8" height="48.5" fill="currentColor" /><circle ref={dot} cx="15.5" cy="21" r="8.6" fill="#ffc20e" /></svg><span aria-hidden="true">nhar</span></span>);
}

/** sun through one day on the shared time axis */
export function SunBar({ spans, today, now = false }: { spans: Span[]; today: string; now?: boolean }) {
  const id = useDay((d) => d.id), d = daylight(dateOf(id, today));
  const say = spans.length ? 'Sun from ' + spans.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(' and ') : 'No direct sun';
  return (<div className="bar" role="img" aria-label={say} data-now={now || undefined} style={{ '--rise': pct(d.rise) + '%', '--set': pct(d.set) + '%' } as React.CSSProperties}>{spans.map(([a, b]) => <b key={a} style={{ left: pct(a) + '%', width: pct(b) - pct(a) + '%' }} />)}</div>);
}

export const DAYS: { id: DayId; label: string; long: string }[] = [{ id: 'today', label: 'Today', long: 'today' }, { id: 'dec', label: 'December', long: '21 December' }, { id: 'mar', label: 'March', long: '20 March' }, { id: 'jun', label: 'June', long: '21 June' }];
export function DayPick({ plain = false }: { plain?: boolean }) {
  const id = useDay((d) => d.id);
  return (<div className={plain ? 'days' : 'seg'} role="group" aria-label="Day of the year">{DAYS.map((x) => <button key={x.id} type="button" aria-pressed={id === x.id} onClick={() => day.set({ id: x.id, moved: true })}>{x.label}</button>)}</div>);
}
export function DaySelect() { const id = useDay((d) => d.id); return <select className="pick low" aria-label="Day of the year" value={id} onChange={(e) => day.set({ id: e.target.value as DayId, moved: true })}>{DAYS.map((d) => <option key={d.id} value={d.id}>{d.id === 'today' ? 'Today' : d.long}</option>)}</select>; }
export function Play() {
  const on = useDay((d) => d.playing);
  return (<button type="button" className="play" onClick={() => day.play()} aria-label={on ? 'Stop the day' : 'Play the day from sunrise to dusk'}>{on ? <svg viewBox="0 0 16 16"><path d="M3 2h3.6v12H3zM9.4 2H13v12H9.4z" /></svg> : <svg viewBox="0 0 16 16"><path d="M3.5 1.4 14 8 3.5 14.6z" /></svg>}</button>);
}
export function Clock() {
  const el = useRef<HTMLElement>(null);
  useEffect(() => { const f = () => { if (el.current) el.current.textContent = clock(day.get().min); }; f(); return day.on(f); }, []);
  return <strong ref={el} className="num" suppressHydrationWarning>10:00</strong>;
}

/** picture of the plan at the hour on the sun strip: six per day, three days a year, and one with the lamps on */
export const STEPS = [0.06, 0.22, 0.4, 0.58, 0.76, 0.93];
export function shotOf(slug: string, date: string, min: number): string {
  const el = sunAt(maltaTime(date, min)).el; if (el < -2.5) return `/stills/${slug}-n.webp`; const d = daylight(date), f = (min - d.rise) / (d.set - d.rise), k = d.top < 42 ? 'd' : d.top < 66 ? 'm' : 'j'; let i = 0; STEPS.forEach((s, j) => { if (Math.abs(s - f) < Math.abs(STEPS[i] - f)) i = j; }); return `/stills/${slug}-${k}${i}.webp`;
}
export function Pic({ slug, today, at, eager = false, alt = '' }: { slug: string; today: string; at?: number; eager?: boolean; alt?: string }) {
  const src = useDay((d) => shotOf(slug, dateOf(d.id, today), at ?? d.min)), [pair, setPair] = useState<[string, string | null]>([src, null]);
  useEffect(() => { if (src === pair[1] || (src === pair[0] && !pair[1])) return; let live = true; const im = new Image(); im.onload = () => { if (live) setPair((p) => [p[1] ?? p[0], src]); }; im.src = src; return () => { live = false; }; }, [src, pair]);
  return (<span className="pic"><img key={pair[0]} src={pair[0]} alt={pair[1] ? '' : alt} width={640} height={480} loading={eager ? 'eager' : 'lazy'} decoding="async" />{pair[1] && <img key={pair[1]} src={pair[1]} alt={alt} width={640} height={480} decoding="async" />}</span>);
}

export function Keep({ slug, name, text = false }: { slug: string; name: string; text?: boolean }) {
  const kept = useKept(), on = kept.includes(slug), [full, setFull] = useState(false);
  useEffect(() => { if (!full) return; const t = setTimeout(() => setFull(false), 3200); return () => clearTimeout(t); }, [full]);
  const go = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); setFull(keep.toggle(slug) === 'full'); };
  const toast = full && <span className="toast" role="status">You can compare three homes at a time. Take one out first.</span>;
  if (text) return (<><button type="button" className="btn line" aria-pressed={on} onClick={go}>{on ? 'Remove from compare' : 'Add to compare'}</button>{toast}</>);
  return (<><button type="button" className="keep" aria-pressed={on} aria-label={on ? `Remove ${name} from compare` : `Add ${name} to compare`} onClick={go}><svg viewBox="0 0 22 22"><path d="M5.5 3h11v16L11 14.6 5.5 19z" strokeLinejoin="round" /></svg></button>{toast}</>);
}
