'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { addHome, addViewing, dropHome, resetDesk, saveEdit, setViewing, type Status } from '@/lib/desk';
import { PLACES } from '@/lib/homes';
import { listing } from '@/lib/listings';
import PLANS from '@/lib/plans.json';
import { beam } from '@/lib/sunlight';
import { maskFor } from '@/lib/masks';
import { clock, maltaNow, maltaTime, sunAt } from '@/lib/sun';

export type BookState = { ok?: { when: string; lit: boolean }; error?: string; name?: string; email?: string } | null;
const text = (f: FormData, k: string, n: number) => String(f.get(k) ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
export async function book(_: BookState, f: FormData): Promise<BookState> {
  const slug = text(f, 'slug', 40), day = text(f, 'day', 10), min = Number(f.get('min')), name = text(f, 'name', 60), email = text(f, 'email', 90), h = await listing(slug), back = { name, email };
  if (!h || h.status === 'hidden') return { error: 'This home is no longer listed.', ...back }; const now = maltaNow();
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(min) || min < 480 || min > 1140 || day < now.date || (day === now.date && min <= now.min)) return { error: 'That time has passed. Pick another one.', ...back };
  if (name.length < 2) return { error: 'Tell us your name.', ...back }; if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: 'Check the email address. It should look like name@example.com.', ...back };
  await addViewing({ slug, day, min, name, email }); revalidatePath('/agent'); const s = sunAt(maltaTime(day, min)), m = maskFor(h);
  return { ok: { when: `${new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })} at ${clock(min)}`, lit: !!m && beam(m, s.az, s.el) >= 0.25 } };
}
const STAT = ['open', 'reserved', 'hidden'];
export async function editPrice(slug: string, price: number) { const h = await listing(slug); if (!h || !Number.isFinite(price)) return; await saveEdit(slug, { price: Math.round(Math.min(9_999_999, Math.max(100, price))) }); revalidatePath('/', 'layout'); }
export async function editStatus(slug: string, status: string) { const h = await listing(slug); if (!h || !STAT.includes(status)) return; await saveEdit(slug, { status: status as Status }); revalidatePath('/', 'layout'); }
export async function answerViewing(id: string, yes: boolean) { await setViewing(String(id).slice(0, 12), yes ? 'confirmed' : 'declined'); revalidatePath('/agent'); }
export async function removeHome(slug: string) { await dropHome(String(slug).slice(0, 40)); revalidatePath('/', 'layout'); }
export async function startOver() { await resetDesk(); revalidatePath('/', 'layout'); }
export async function createHome(_: string | null, f: FormData): Promise<string | null> {
  const name = text(f, 'name', 28), deal = f.get('deal') === 'sale' ? 'sale' : 'rent', price = Number(f.get('price')), area = PLACES.find((p) => p.id === f.get('place'))?.area, plan = String(f.get('plan')), faces = Number(f.get('faces')), floors = Math.min(12, Math.max(1, Number(f.get('floors')) || 1)), floor = Math.min(floors - 1, Math.max(0, Number(f.get('floor')) || 0));
  if (name.length < 2) return 'Give the home a name.'; if (!Number.isFinite(price) || price < 100 || price > 9_999_999) return 'Enter a price between €100 and €9,999,999.'; if (!area || !(plan in PLANS) || !Number.isFinite(faces)) return 'Pick a place, a plan and a direction.';
  const slug = 'my-' + (name.normalize('NFD').replace(/[^\w\s-]/g, '').toLowerCase().trim().replace(/[\s_-]+/g, '-').slice(0, 24) || 'home');
  await addHome({ slug, name, deal, price: Math.round(price), area, plan, faces: ((Math.round(faces) % 360) + 360) % 360, floor, floors, lift: floors > 3 }); revalidatePath('/', 'layout'); redirect('/homes/' + slug);
}
