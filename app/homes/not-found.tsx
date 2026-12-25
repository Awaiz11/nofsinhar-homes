import Link from 'next/link';
export default function NotFound() { return (<div className="wrap part none"><h1 style={{ fontSize: 'clamp(34px,4vw,56px)' }}>This home is not listed</h1><p className="lede">It may have been hidden at the demo desk, or the address has a typo.</p><Link className="btn" href="/homes">See all homes</Link></div>); }
