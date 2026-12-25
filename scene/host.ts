import AREAS from '@/lib/areas.json';
import { FlatView } from './flat';
import { MapView } from './map';
import { stage } from './stage';

/* The canvas, the islands and the rooms are made once and handed from page to page. */
let map: MapView | null = null, up: Promise<void> | null = null, flat: FlatView | null = null;
export { stage };
export function getMap() { const s = stage(); if (!s) return null; if (!map) { map = new MapView(s.tier, AREAS as any, '/map/', s.touch); up = map.load(); const m = map; up.then(() => m.warm(s.r, s.idle)).catch(() => {}); up.catch(() => { map = null; }); } return { stage: s, map, ready: up! }; }
export function getFlat() { const s = stage(); if (!s) return null; flat ??= new FlatView(s.tier, s.touch); return { stage: s, flat }; }
/** the outline of the islands, for framing them */
export const ISLES: [number, number][] = [[-17659, 13108], [-17058, 9554], [-11158, 15275], [-3093, 9449], [-12575, 6744], [-4479, 4466], [-413, 5881], [-4093, -4964], [-511, -9425], [5333, -13675], [13449, -16713], [17525, -14513], [17551, -8413], [12610, -3399], [5869, 1074]];
