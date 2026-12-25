import 'server-only';
import { neon } from '@neondatabase/serverless';
import { and, eq, lt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/neon-http';
import { added, edits, viewings } from '@/db/schema';
import type { Added, Desk, Edit, Status, Viewing } from './desk';

const sql = neon(process.env.DATABASE_URL!), db = drizzle(sql); let made: Promise<void> | null = null;
/** first call sets the tables up and clears yesterday's demo data */
const ready = () => (made ??= (async () => {
  await sql`create table if not exists nof_edits (visitor text not null, slug text not null, price integer, status text, changed timestamptz not null default now(), primary key (visitor, slug))`;
  await sql`create table if not exists nof_viewings (id text primary key, visitor text not null, slug text not null, day text not null, min integer not null, name text not null, email text not null, note text, status text not null default 'new', made timestamptz not null default now())`;
  await sql`create table if not exists nof_added (id text primary key, visitor text not null, home jsonb not null, made timestamptz not null default now())`;
  const old = new Date(Date.now() - 864e5); await Promise.all([db.delete(edits).where(lt(edits.changed, old)), db.delete(viewings).where(lt(viewings.made, old)), db.delete(added).where(lt(added.made, old))]);
})().catch((e) => { made = null; throw e; }));

export async function read(v: string): Promise<Desk> {
  await ready(); const [e, w, a] = await Promise.all([db.select().from(edits).where(eq(edits.visitor, v)), db.select().from(viewings).where(eq(viewings.visitor, v)), db.select().from(added).where(eq(added.visitor, v))]);
  return { edits: Object.fromEntries(e.map((x) => [x.slug, { ...(x.price !== null ? { price: x.price } : {}), ...(x.status ? { status: x.status as Status } : {}) }])), viewings: w.map((x) => ({ id: x.id, slug: x.slug, day: x.day, min: x.min, name: x.name, email: x.email, note: x.note ?? undefined, status: x.status as Viewing['status'], made: x.made.getTime() })), added: a.map((x) => x.home as Added) };
}
export async function saveEdit(v: string, slug: string, e: Edit) { await ready(); const set = { ...(e.price !== undefined ? { price: e.price } : {}), ...(e.status ? { status: e.status } : {}), changed: new Date() }; await db.insert(edits).values({ visitor: v, slug, ...set }).onConflictDoUpdate({ target: [edits.visitor, edits.slug], set }); }
export async function addViewing(v: string, w: Viewing) { await ready(); await db.insert(viewings).values({ id: w.id, visitor: v, slug: w.slug, day: w.day, min: w.min, name: w.name, email: w.email, note: w.note ?? null, status: w.status }); }
export async function setViewing(v: string, id: string, status: string) { await ready(); await db.update(viewings).set({ status }).where(and(eq(viewings.visitor, v), eq(viewings.id, id))); }
export async function addHome(v: string, h: Added) { await ready(); await db.insert(added).values({ id: `${v}:${h.slug}`, visitor: v, home: h }).onConflictDoUpdate({ target: added.id, set: { home: h } }); }
export async function dropHome(v: string, slug: string) { await ready(); await db.delete(added).where(and(eq(added.visitor, v), eq(added.id, `${v}:${slug}`))); }
export async function reset(v: string) { await ready(); await Promise.all([db.delete(edits).where(eq(edits.visitor, v)), db.delete(viewings).where(eq(viewings.visitor, v)), db.delete(added).where(eq(added.visitor, v))]); }
