import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Page not found' };
export default function NotFound() { return (<div className="wrap part none"><h1 style={{ fontSize: 'clamp(34px,4vw,56px)' }}>There is no page here</h1><p className="lede">The address may have a typo. The list of homes is a good place to go on from.</p><Link className="btn" href="/homes">See all homes</Link></div>); }
