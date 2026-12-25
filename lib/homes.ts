import raw from './homes.json';
import type { Span, DayId } from './sunlight';
export type AreaId = 'sliema' | 'stjulians' | 'valletta' | 'birgu' | 'mdina' | 'marsaxlokk' | 'mellieha' | 'victoria' | 'xlendi';
export type Room = { id: string; label: string; kind: 'living' | 'kitchen' | 'bed' | 'bath' | 'hall' | 'utility' | 'court'; m2: number; r: number[] };
export type Home = {
  slug: string; name: string; means: string; deal: 'rent' | 'sale'; price: number; lift: boolean; title: string; about: string; extras: string[];
  area: AreaId; place: string; placeId: string; kind: string; plan: string; beds: number; baths: number; m2: number; out: number; floor: number; floors: number; faces: number; sea: boolean;
  x: number; y: number; z: number; z0: number; z1: number; bid: number; top: number; n: number[]; rooms: Room[]; decks: { id: string; label: string; m2: number; r: number[] }[]; stands: string[];
  /** set for homes an agent added; they borrow the plan and pictures of another home */
  like?: string; turnedFrom?: number;
};
export type SunDays = Record<DayId, Record<string, Span[]>>;
/** a home as the pages see it: with its sun worked out and the agent's changes applied */
export type Listing = Home & { status: 'open' | 'reserved' | 'hidden'; sun: SunDays; mine?: boolean; edited?: boolean };
export const HOMES = raw as unknown as Home[];
export const PLACES = [
  { id: 'sliema', area: 'sliema', name: 'Sliema' }, { id: 'st-julians', area: 'stjulians', name: 'St Julian’s' }, { id: 'valletta', area: 'valletta', name: 'Valletta' }, { id: 'three-cities', area: 'birgu', name: 'Three Cities' },
  { id: 'rabat', area: 'mdina', name: 'Rabat' }, { id: 'marsaxlokk', area: 'marsaxlokk', name: 'Marsaxlokk' }, { id: 'mellieha', area: 'mellieha', name: 'Mellieħa' }, { id: 'victoria', area: 'victoria', name: 'Victoria, Gozo' }, { id: 'xlendi', area: 'xlendi', name: 'Xlendi, Gozo' },
] as const;
const DIR = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const facing = (az: number) => DIR[Math.round((((az % 360) + 360) % 360) / 45) % 8];
export const money = (n: number) => '€' + Math.round(n).toLocaleString('en-GB');
export const price = (h: Pick<Home, 'deal' | 'price'>) => money(h.price) + (h.deal === 'rent' ? ' a month' : '');
export const pinPrice = (h: Pick<Home, 'deal' | 'price'>) => (h.deal === 'rent' ? money(h.price) : h.price >= 1e6 ? `€${(h.price / 1e6).toFixed(2)}m` : `€${Math.round(h.price / 1000)}k`);
export const beds = (n: number) => (n === 0 ? 'Studio' : n === 1 ? '1 bedroom' : `${n} bedrooms`);
const ORD = ['Ground', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
export const floorName = (h: Pick<Home, 'floor' | 'floors'>) => (h.floors === 1 ? 'Single storey' : h.floor === h.floors - 1 && h.floors > 2 ? 'Top floor' : `${ORD[h.floor]} floor`);
