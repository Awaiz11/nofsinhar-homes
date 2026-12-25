import type { Metadata } from 'next';
import Desk, { type Request } from '@/components/Desk';
import { readDesk } from '@/lib/desk';
import { listings, today } from '@/lib/listings';
import { maskFor } from '@/lib/masks';
import { maltaTime, sunAt } from '@/lib/sun';
import { beam } from '@/lib/sunlight';
export const metadata: Metadata = { title: 'Agent desk', description: 'A demo desk: change prices, answer viewings and add a home.', robots: { index: false } };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const homes = await listings(true), d = await readDesk(), t = today(), at = (n: number) => new Date(Date.parse(t + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const say = (x: string) => new Date(x + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }), lit = (slug: string, day: string, min: number) => { const h = homes.find((x) => x.slug === slug), m = h && maskFor(h), s = sunAt(maltaTime(day, min)); return !!m && beam(m, s.az, s.el) >= 0.25; };
  const mine: Request[] = [...d.viewings].reverse().filter((v) => homes.some((h) => h.slug === v.slug)).map((v) => ({ id: v.id, slug: v.slug, home: homes.find((h) => h.slug === v.slug)!.name, when: say(v.day), min: v.min, lit: lit(v.slug, v.day, v.min), name: v.name, email: v.email, status: v.status }));
  const ex: Request[] = ([['ex1', 'harruba', 2, 630, 'A couple moving from Gozo', 'new'], ['ex2', 'ghabex', 3, 1020, 'A buyer with a dog', 'new'], ['ex3', 'dawl', 1, 540, 'A nurse who works nights', 'confirmed']] as const).filter(([, s]) => homes.some((h) => h.slug === s)).map(([id, slug, n, min, name, status]) => ({ id, slug, home: homes.find((h) => h.slug === slug)!.name, when: say(at(n)), min, lit: lit(slug, at(n), min), name, email: '', status, example: true }));
  return (<div className="wrap desk"><h1 style={{ fontSize: 'clamp(36px,4.4vw,62px)', marginBottom: 22 }}>Agent desk</h1><Desk homes={[...homes].sort((a, b) => Number(!!b.mine) - Number(!!a.mine))} requests={[...mine, ...ex]} today={t} changed={!!(Object.keys(d.edits).length || d.added.length || d.viewings.length)} /></div>);
}
