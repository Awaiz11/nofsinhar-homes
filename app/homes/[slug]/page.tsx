import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Booking, { type SlotDay } from '@/components/Booking';
import HomeView from '@/components/HomeView';
import { Pic, SunBar } from '@/components/bits';
import { beds, facing, money, price, type Listing } from '@/lib/homes';
import { listing, listings, today } from '@/lib/listings';
import { maskFor } from '@/lib/masks';
import SHOTS from '@/lib/shots.json';
import { clock, maltaNow, maltaTime, sunAt } from '@/lib/sun';
import { beam, total } from '@/lib/sunlight';

export const dynamic = 'force-dynamic';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const h = await listing((await params).slug); if (!h) return { title: 'Home not found' }; return { title: `${h.name}, ${h.place}`, description: `${h.title}. ${price(h)}, ${h.m2} m², faces ${facing(h.faces)}.`, openGraph: { images: [`/stills/${h.like ?? h.slug}-in-${firstShot(h)}.webp`] } }; }
const ORDER = ['living', 'terrace', 'yard', 'balcony', 'bed', 'kitchen', 'back', 'bed2', 'side', 'bed3'];
const shots = (h: Listing) => { const s = (SHOTS as unknown as Record<string, Record<string, [string, number]>>)[h.like ?? h.slug] ?? {}; return ORDER.filter((r) => s[r]).map((r) => ({ id: r, date: s[r][0], min: s[r][1] })); };
const firstShot = (h: Listing) => shots(h)[0]?.id ?? 'living';
const month = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export default async function Page({ params }: P) {
  const h = await listing((await params).slug); if (!h || h.status === 'hidden') notFound();
  const all = await listings(), t = today(), mask = maskFor(h), now = maltaNow();
  const days: SlotDay[] = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.parse(t + 'T12:00:00Z') + (i + 1) * 864e5), date = d.toISOString().slice(0, 10); return { date, name: d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), when: month(date), slots: [540, 630, 720, 840, 930, 1020].map((min) => { const s = sunAt(maltaTime(date, min)); return { min, lit: !!mask && beam(mask, s.az, s.el) >= 0.25, gone: date === now.date && min <= now.min }; }) }; });
  const close = all.filter((x) => x.slug !== h.slug && x.status === 'open').map((x) => ({ x, d: (x.deal === h.deal ? 0 : 6) + Math.abs(x.beds - h.beds) * 1.4 + Math.abs(Math.log(x.price / h.price)) * (x.deal === h.deal ? 3 : 0) + (x.area === h.area ? 0 : 1.2) + Math.abs(total(x.sun.today.living ?? []) - total(h.sun.today.living ?? [])) / 200 })).sort((a, b) => a.d - b.d).slice(0, 4).map((o) => o.x);
  const name = (id: string) => h.rooms.find((r) => r.id === id)?.label.replace(/Living.*/, 'Living room').replace('Kitchen and dining', 'Kitchen') ?? h.decks.find((d) => d.id === id)?.label ?? id, pics = shots(h).slice(0, 5), fee = h.price * 0.5 * 1.18;
  return (
    <>
      <HomeView home={h} today={t} />
      {pics.length > 0 && <section className="part wrap"><header><h2>{h.like ? 'A home with the same plan' : 'From where you would sit'}</h2></header><div className="shots" data-n={pics.length}>{pics.map((p, i) => <figure key={p.id}><img src={`/stills/${h.like ?? h.slug}-in-${p.id}.webp`} alt={`${name(p.id)} at ${clock(p.min)} on ${month(p.date)}`} width={1200} height={800} loading={i ? 'lazy' : 'eager'} decoding="async" /><figcaption>{name(p.id)}, {month(p.date)}, <span className="num">{clock(p.min)}</span></figcaption></figure>)}</div></section>}
      <section className="part wrap two">
        <div><h2>Rooms and extras</h2><ul className="plain" style={{ marginTop: 18 }}>{h.rooms.filter((r) => r.label).map((r) => <li key={r.id}><span>{r.label}</span><span className="num">{r.m2} m²</span></li>)}{h.decks.map((d) => <li key={d.id}><span>{d.label}</span><span className="num">{d.m2} m²</span></li>)}</ul>{h.extras.length > 0 && <p style={{ marginTop: 18 }}>{h.extras.join('. ')}.</p>}</div>
        <div><h2>{h.deal === 'rent' ? 'What you pay on signing' : 'What buying it costs'}</h2>
          {h.deal === 'rent' ? <><ul className="plain num" style={{ marginTop: 18 }}><li><span>First month</span><span>{money(h.price)}</span></li><li><span>Deposit, one month, returned at the end</span><span>{money(h.price)}</span></li><li><span>Agency fee, half a month and 18% VAT</span><span>{money(fee)}</span></li><li><strong>To have ready</strong><strong>{money(h.price * 2 + fee)}</strong></li></ul><p className="dim" style={{ marginTop: 16 }}>A long let in Malta runs for at least a year and the owner registers it with the Housing Authority. Deposit and fee follow common practice, so ask before you sign.</p></> : <><ul className="plain num" style={{ marginTop: 18 }}><li><span>Price</span><span>{money(h.price)}</span></li><li><span>Paid at the promise of sale, usually 10%</span><span>{money(h.price * 0.1)}</span></li><li><span>Stamp duty, standard rate of 5%</span><span>{money(h.price * 0.05)}</span></li><li><strong>Price and duty</strong><strong>{money(h.price * 1.05)}</strong></li></ul><p className="dim" style={{ marginTop: 16 }}>One fifth of the duty is due with the promise of sale, the rest at the final deed. Notary and searches come on top, and some buyers pay less duty. Ask your notary.</p></>}
        </div>
      </section>
      <section className="part wrap" id="viewing">{h.status === 'reserved' ? <div className="book"><h2>{h.name} is reserved</h2><p className="lede" style={{ marginTop: 10 }}>Somebody has agreed terms on it. The homes below are close in size and sun.</p></div> : <Booking slug={h.slug} name={h.name} days={days} />}</section>
      <section className="part wrap"><header><h2>Close to this one</h2></header><div className="cards">{close.map((x) => <Link key={x.slug} className="card" href={'/homes/' + x.slug}><Pic slug={x.like ?? x.slug} today={t} /><h3>{x.name} <span>{x.place}</span></h3><p><strong className="num">{price(x)}</strong><br />{beds(x.beds)}, {x.m2} m², faces {facing(x.faces)}</p><SunBar spans={x.sun.today.living ?? []} today={t} /></Link>)}</div></section>
    </>
  );
}
