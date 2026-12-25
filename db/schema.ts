import { integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

/* Every visitor to the demo desk works on their own copy: rows carry the visitor's id and are thrown away after a day. */
export const edits = pgTable('nof_edits', { visitor: text('visitor').notNull(), slug: text('slug').notNull(), price: integer('price'), status: text('status'), changed: timestamp('changed', { withTimezone: true }).notNull().defaultNow() }, (t) => [primaryKey({ columns: [t.visitor, t.slug] })]);
export const viewings = pgTable('nof_viewings', { id: text('id').primaryKey(), visitor: text('visitor').notNull(), slug: text('slug').notNull(), day: text('day').notNull(), min: integer('min').notNull(), name: text('name').notNull(), email: text('email').notNull(), note: text('note'), status: text('status').notNull().default('new'), made: timestamp('made', { withTimezone: true }).notNull().defaultNow() });
export const added = pgTable('nof_added', { id: text('id').primaryKey(), visitor: text('visitor').notNull(), home: jsonb('home').notNull(), made: timestamp('made', { withTimezone: true }).notNull().defaultNow() });
