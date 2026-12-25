import type { Metadata } from 'next';
import Link from 'next/link';
import NewHome from '@/components/NewHome';
import { today } from '@/lib/listings';
export const metadata: Metadata = { title: 'Add a home', robots: { index: false } };
export const dynamic = 'force-dynamic';
export default function Page() { return (<div className="wrap desk"><p style={{ marginBottom: 12 }}><Link className="link" href="/agent">Back to the desk</Link></p><h1 style={{ fontSize: 'clamp(36px,4.4vw,62px)', marginBottom: 30 }}>Add a home</h1><NewHome today={today()} /></div>); }
