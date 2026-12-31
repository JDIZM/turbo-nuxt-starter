import { logger } from "logger"
import { eq } from "drizzle-orm"
import { getDb } from "db-schema/drizzle"
import {
  accounts,
  insertAccountSchema,
  updateAccountSchema,
  type NewAccount,
  type Account,
} from "db-schema"
import { HttpErrors } from "helpers"

/**
 * Create a new account record in the database
 * @param account - Account data including uuid from Supabase Auth
 * @returns The created account UUID
 */
export async function createDbAccount(account: NewAccount): Promise<string> {
  const validationResult = insertAccountSchema.safeParse(account)

  if (!validationResult.success) {
    throw HttpErrors.BadRequest(`Account validation failed: ${validationResult.error.message}`)
  }

  const db = getDb()
  // Supabase returns the same user when someone signs up again before they confirm their email.
  await db.insert(accounts).values(account).onConflictDoNothing({ target: accounts.uuid })

  logger.info(`Created account with UUID: ${account.uuid}`)

  return account.uuid
}

/**
 * Get a single account by UUID
 * @param uuid - Account UUID
 * @returns Account or null if not found
 */
export async function getAccountById(uuid: string): Promise<Account | null> {
  const db = getDb()
  const result = await db.select().from(accounts).where(eq(accounts.uuid, uuid))

  const account = result[0] || null

  if (!account) {
    logger.debug(`Account not found: ${uuid}`)
  }

  return account
}

/**
 * Update an account by UUID
 * @param uuid - Account UUID
 * @param updates - Partial account data to update
 * @returns Updated account
 */
export async function updateAccount(
  uuid: string,
  updates: Partial<Omit<Account, "uuid" | "createdAt">>
): Promise<Account> {
  const validationResult = updateAccountSchema.safeParse(updates)

  if (!validationResult.success) {
    throw HttpErrors.BadRequest(`Account validation failed: ${validationResult.error.message}`)
  }

  const db = getDb()
  const response = await db.update(accounts).set(updates).where(eq(accounts.uuid, uuid)).returning()

  const result = response[0]

  if (!result) {
    throw HttpErrors.NotFound(`Account with UUID ${uuid}`)
  }

  logger.info(`Updated account: ${uuid}`)

  return result
}

/**
 * Delete an account by UUID
 * @param uuid - Account UUID
 * @returns Deleted account UUID
 */
export async function deleteAccount(uuid: string): Promise<string> {
  const db = getDb()
  const response = await db.delete(accounts).where(eq(accounts.uuid, uuid)).returning()

  const result = response[0]

  if (!result) {
    throw HttpErrors.NotFound(`Account with UUID ${uuid}`)
  }

  logger.info(`Deleted account: ${uuid}`)

  return result.uuid
}
