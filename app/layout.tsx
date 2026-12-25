import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),
  title: { default: 'Nofsinhar: homes in Malta, by the sun they get', template: '%s | Nofsinhar' },
  description: 'Find a home in Malta or Gozo by the hours of sun in its rooms. Every home is a 3D plan on its real street, at any hour of the year. A design concept.',
  openGraph: { type: 'website', siteName: 'Nofsinhar', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Malta and Gozo from above, and a flat with the sun coming in' }] },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#101b2e', width: 'device-width', initialScale: 1 };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><link rel="preload" href="/fonts/familjen.woff2" as="font" type="font/woff2" crossOrigin="" /></head>
      <body><a className="skip" href="#main">Skip to the page</a><Header /><main id="main">{children}</main><Footer /></body>
    </html>
  );
}
