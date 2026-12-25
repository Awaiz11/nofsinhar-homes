import type { NextConfig } from 'next';

const week = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
const config: NextConfig = {
  poweredByHeader: false,
  /** models, light and pictures change only when a home is rebuilt, so browsers may keep them for a day */
  headers: async () => [{ source: '/:dir(homes|map|stills)/:file(.*\\.(?:bin|webp))', headers: week }, { source: '/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }],
};
export default config;
