import Link from 'next/link';
import Hero from '@/components/Hero';
import { OneRoom, When } from '@/components/Parts';
import { listings, today } from '@/lib/listings';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const homes = await listings(), t = today();
  return (
    <>
      <Hero homes={homes} today={t} />
      <When homes={homes} today={t} />
      <OneRoom home={homes.find((h) => h.slug === 'harruba') ?? homes[0]} />
      <section className="part wrap"><header><h2>How we know</h2></header>
        <div className="how"><div><h3>The street is there</h3><p>Hills, coast, roads and the outlines of houses come from open maps. Every balcony overhead and every roof across the road can take the sun away, so they are all counted.</p></div><div><h3>The rooms are built</h3><p>Each plan has its walls, windows, frames and balconies in true size. Light that comes in bounces off the floor and the walls the way it does at home.</p></div><div><h3>The sun is where it will be</h3><p>Its place over Malta is worked out for the minute you choose. Look at December before you sign in June.</p></div></div>
        <p style={{ marginTop: 26 }}><Link className="link" href="/how">Read how it works, and what is invented</Link></p>
      </section>
      <section className="part wrap"><div className="desk-call"><div><h2>Letting or selling a home?</h2><p className="lede" style={{ marginTop: 12 }}>Pick a plan, turn it to face your street and see its hours of sun before you publish. The desk is a demo, so try anything.</p></div><Link className="btn" href="/agent">Open the agent desk</Link></div></section>
    </>
  );
}
