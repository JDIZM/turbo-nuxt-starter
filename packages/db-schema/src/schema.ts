import { pgTable, uuid, timestamp, text } from "drizzle-orm/pg-core"
import { createInsertSchema, createSelectSchema } from "drizzle-zod"
import { z } from "zod"

/**
 * Accounts table
 * Note: Passwords are handled by Supabase Auth, not stored in this table
 * UUID must match the Supabase Auth user ID
 *
 * Every table needs .enableRLS(). Supabase serves the public schema over its own API, so without
 * it anyone with the publishable key can read the table. With no policies that API sees nothing.
 * This API connects as the table owner, which row-level security does not restrict.
 */
export const accounts = pgTable("accounts", {
  uuid: uuid("uuid").primaryKey(),
  email: text("email").unique().notNull(),
  fullName: text("full_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}).enableRLS()

/**
 * Zod schemas for validation
 */
export const insertAccountSchema = createInsertSchema(accounts, {
  email: z.email(),
  fullName: z.string().min(1).max(255),
})

export const selectAccountSchema = createSelectSchema(accounts)

export const updateAccountSchema = insertAccountSchema
  .partial()
  .omit({ uuid: true, createdAt: true })

/**
 * TypeScript types
 */
export type Account = typeof accounts.$inferSelect
export type NewAccount = typeof accounts.$inferInsert
