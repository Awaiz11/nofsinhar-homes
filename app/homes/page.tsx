import type { Metadata } from 'next';
import { Suspense } from 'react';
import Browse from '@/components/Browse';
import { listings, today } from '@/lib/listings';
export const metadata: Metadata = { title: 'Homes', description: 'Flats, penthouses and townhouse floors in Malta and Gozo, sorted by the hours of sun in the living room.' };
export const dynamic = 'force-dynamic';
export default async function Page() { const homes = await listings(); return <Suspense><Browse homes={homes} today={today()} /></Suspense>; }
