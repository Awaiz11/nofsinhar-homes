'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { book, type BookState } from '@/app/actions';
import { clock } from '@/lib/sun';

export type SlotDay = { date: string; name: string; when: string; slots: { min: number; lit: boolean; gone: boolean }[] };
export default function Booking({ slug, name, days }: { slug: string; name: string; days: SlotDay[] }) {
  const [pick, setPick] = useState<{ date: string; min: number; lit: boolean } | null>(null), [st, act, busy] = useActionState<BookState, FormData>(book, null), d = pick && days.find((x) => x.date === pick.date), sunny = days.some((x) => x.slots.some((q) => q.lit && !q.gone));
  if (st?.ok) return (<div className="book done" role="status"><h2>You are seeing {name} on {st.ok.when}</h2><p className="lede">{st.ok.lit ? 'The living room will be in the sun while you are there.' : 'The living room will be in the shade at that hour, so look at the light on the walls.'} This is a concept site, so nobody has been emailed. Your request is waiting at the demo desk, where you can confirm it yourself.</p><Link className="btn" href="/agent">Open the demo desk</Link></div>);
  return (
    <div className="book">
      <h2>{sunny ? 'See it when the sun is in it' : 'Pick a time to visit'}</h2>
      <p className="lede" style={{ marginTop: 10 }}>{sunny ? `Pick a time to visit ${name}. A yellow dot means the living room is in the sun then.` : `This week the living room of ${name} gets no sun at these hours. The bars above show when it does.`}</p>
      <div className="grid7">{days.map((x) => <div key={x.date}><h3>{x.name}<span>{x.when}</span></h3>{x.slots.map((s) => <button key={s.min} type="button" className="slot" disabled={s.gone} aria-pressed={pick?.date === x.date && pick.min === s.min} aria-label={`${x.name} ${x.when} at ${clock(s.min)}, ${s.lit ? 'living room in the sun' : 'living room in the shade'}`} onClick={() => setPick({ date: x.date, min: s.min, lit: s.lit })}><i data-lit={s.lit} />{clock(s.min)}</button>)}</div>)}</div>
      {sunny && <p className="key"><span><i className="on" />Sun in the living room</span><span><i />Shade</span></p>}
      {pick && d && (<form action={act}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="day" value={pick.date} /><input type="hidden" name="min" value={pick.min} /><label className="field"><span>Your name</span><input name="name" autoComplete="name" required maxLength={60} defaultValue={st?.name} /></label><label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required maxLength={90} defaultValue={st?.email} aria-invalid={st?.error ? true : undefined} /></label><button className="btn" disabled={busy}>{busy ? 'Booking' : `Book ${d.name} at ${clock(pick.min)}`}</button>{st?.error && <p className="err" role="alert">{st.error}</p>}</form>)}
    </div>
  );
}
