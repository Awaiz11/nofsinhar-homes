import type { MetadataRoute } from 'next';
import { HOMES } from '@/lib/homes';
const U = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000';
export default function sitemap(): MetadataRoute.Sitemap { return ['', '/homes', '/compare', '/how', ...HOMES.map((h) => '/homes/' + h.slug)].map((p) => ({ url: U + p })); }
