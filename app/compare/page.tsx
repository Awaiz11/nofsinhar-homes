import type { Metadata } from 'next';
import Compare from '@/components/Compare';
import { listings, today } from '@/lib/listings';
export const metadata: Metadata = { title: 'Compare', description: 'Up to three homes side by side, room by room, on the same clock.' };
export const dynamic = 'force-dynamic';
export default async function Page() { const homes = await listings(); return (<div className="wrap" style={{ paddingTop: 40 }}><h1 style={{ fontSize: 'clamp(36px,4.4vw,62px)' }}>Compare homes</h1><Compare homes={homes} today={today()} /></div>); }
