import 'server-only';
import type { Home } from './homes';
import { fromAdded, masksOf } from './listings';
/** the living room's table of sun, for traced homes and for added ones */
export function maskFor(h: Home): string | undefined { return h.like ? fromAdded({ slug: h.slug, name: h.name, deal: h.deal, price: h.price, area: h.area, plan: h.plan, faces: h.faces, floor: h.floor, floors: h.floors, lift: h.lift }).masks.living : masksOf(h.slug).living; }
