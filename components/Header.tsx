'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useKept } from '@/lib/day';
import { Logo } from './bits';
const NAV = [['/homes', 'Homes'], ['/compare', 'Compare'], ['/agent', 'For agents'], ['/how', 'How it works']] as const;
export default function Header() {
  const at = usePathname(), kept = useKept(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [at]);
  useEffect(() => { if (!open) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [open]);
  return (<header className={'top' + (at === '/' ? ' over' : '')}><div className="wrap"><Link href="/" aria-label="Nofsinhar, start page" style={{ textDecoration: 'none' }}><Logo /></Link><button type="button" className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}{!open && kept.length > 0 && <span className="count">{kept.length}</span>}</button><nav id="nav" data-open={open} aria-label="Main">{NAV.map(([h, t]) => <Link key={h} href={h} aria-current={at.startsWith(h) ? 'page' : undefined}>{t}{h === '/compare' && kept.length > 0 && <span className="count">{kept.length}</span>}</Link>)}</nav></div></header>);
}
