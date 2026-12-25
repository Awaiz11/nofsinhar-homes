'use client';
import Link from 'next/link';
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { answerViewing, editPrice, editStatus, removeHome, startOver } from '@/app/actions';
import { day, useDay } from '@/lib/day';
import { beds, money, type Listing } from '@/lib/homes';
import { clock } from '@/lib/sun';
import { total } from '@/lib/sunlight';
import { DAYS, DayPick, SunBar } from './bits';

export type Request = { id: string; slug: string; home: string; when: string; min: number; lit: boolean; name: string; email: string; status: 'new' | 'confirmed' | 'declined'; example?: boolean };
export default function Desk({ homes, requests, today, changed }: { homes: Listing[]; requests: Request[]; today: string; changed: boolean }) {
  const [say, setSay] = useState(''), [busy, go] = useTransition(), id = useDay((d) => d.id), [reqs, setReq] = useOptimistic(requests, (l, p: { id: string; status: Request['status'] }) => l.map((r) => (r.id === p.id ? { ...r, status: p.status } : r))), fresh = reqs.filter((r) => r.status === 'new').length;
  useEffect(() => { day.init(today); }, [today]);
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(''), 2600); return () => clearTimeout(t); }, [say]);
  const answer = (r: Request, yes: boolean) => go(async () => { setReq({ id: r.id, status: yes ? 'confirmed' : 'declined' }); await answerViewing(r.id, yes); setSay(yes ? 'Viewing confirmed' : 'Viewing declined'); });
  return (
    <>
      <div className="notice"><p>This is a demo desk. What you change here shows on the site for you alone, and it is gone after a day.</p>{changed && <button type="button" className="link" disabled={busy} onClick={() => go(async () => { await startOver(); setSay('Everything is back as it was'); })}>Undo all my changes</button>}</div>
      <section style={{ paddingTop: 44 }}><h2 style={{ fontSize: 30 }}>Viewings{fresh ? `, ${fresh} waiting` : ''}</h2>
        <div style={{ marginTop: 14, borderTop: '2px solid var(--ink)' }}>{reqs.map((r) => <div className="req" key={r.id}><div><strong>{r.home}</strong><br /><span className="dim">{r.name}{r.example ? ' (example)' : ''}</span></div><div className="num">{r.when}<br />{clock(r.min)}</div><div className="key"><span><i className={r.lit ? 'on' : ''} />{r.lit ? 'Living room in the sun' : 'Living room in the shade'}</span></div><div className="do">{r.status === 'new' ? <><button type="button" className="btn small" onClick={() => answer(r, true)}>Confirm</button><button type="button" className="btn small line" onClick={() => answer(r, false)}>Decline</button></> : <span className={r.status === 'confirmed' ? 'status' : 'dim'}>{r.status === 'confirmed' ? 'Confirmed' : 'Declined'}</span>}</div></div>)}</div>
      </section>
      <section style={{ paddingTop: 56 }}><header style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', marginBottom: 16 }}><h2 style={{ fontSize: 30, marginRight: 'auto' }}>{homes.length} homes</h2><DayPick /><Link className="btn small" href="/agent/new">Add a home</Link></header>
        <table className="table"><thead><tr><th>Home</th><th>Price</th><th>Status</th><th style={{ width: '30%' }}>Living room sun, {DAYS.find((x) => x.id === id)!.long}</th><th>Hours</th></tr></thead><tbody>{homes.map((h) => { const s = h.sun[id].living ?? [], t = total(s); return (<tr key={h.slug}><td><Link href={'/homes/' + h.slug} style={{ fontWeight: 600 }}>{h.name}</Link> <span className="dim">{h.place}, {beds(h.beds).toLowerCase()}</span>{h.mine && <> <button type="button" className="link" onClick={() => go(async () => { await removeHome(h.slug); setSay(`${h.name} removed`); })}>Remove</button></>}</td><td><Price h={h} onSave={(v) => go(async () => { await editPrice(h.slug, v); setSay(`${h.name} is now ${money(v)}${h.deal === 'rent' ? ' a month' : ''}`); })} /></td><td><select aria-label={`Status of ${h.name}`} defaultValue={h.status} key={h.status} onChange={(e) => { const v = e.target.value; go(async () => { await editStatus(h.slug, v); setSay(v === 'hidden' ? `${h.name} is hidden from the site` : v === 'reserved' ? `${h.name} is marked reserved` : `${h.name} is open again`); }); }}><option value="open">Open</option><option value="reserved">Reserved</option><option value="hidden">Hidden</option></select></td><td className="wide"><SunBar spans={s} today={today} /></td><td className="num hrs">{(t / 60) | 0} h {String(t % 60).padStart(2, '0')}</td></tr>); })}</tbody></table>
      </section>
      {say && <p className="toast" role="status">{say}</p>}
    </>
  );
}
function Price({ h, onSave }: { h: Listing; onSave: (n: number) => void }) {
  const [v, set] = useState(money(h.price)), was = useRef(h.price); useEffect(() => { was.current = h.price; set(money(h.price)); }, [h.price]);
  const save = () => { const n = Number(v.replace(/[^\d]/g, '')); if (!n || n < 100) { set(money(was.current)); return; } set(money(n)); if (n !== was.current) { was.current = n; onSave(n); } };
  return <><input inputMode="numeric" aria-label={`Price of ${h.name} in euro`} value={v} onChange={(e) => set(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') set(money(was.current)); }} />{h.deal === 'rent' && <span className="dim per"> a month</span>}</>;
}
