import { fileURLToPath } from "node:url"
import { PGlite } from "@electric-sql/pglite"
import { getTableConfig, PgTable } from "drizzle-orm/pg-core"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import { beforeAll, describe, expect, it } from "vitest"
import * as schema from "../src/schema.ts"

const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url))
const client = new PGlite()

beforeAll(async () => {
  await migrate(drizzle(client), { migrationsFolder })
  await client.exec(`
    INSERT INTO accounts (uuid, email, full_name)
    VALUES ('11111111-1111-4111-8111-111111111111', 'alice@example.com', 'Alice');
    -- Supabase grants its browser role access to every table in the public schema.
    CREATE ROLE anon;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO anon;
  `)
})

describe("migrations", () => {
  it("given the schema file, when a migration is made from it, then every table keeps row-level security", () => {
    const tables = Object.values(schema)
      .filter((value) => value instanceof PgTable)
      .map(getTableConfig)

    expect(tables.length).toBeGreaterThan(0)
    expect(tables.filter((table) => !table.enableRLS)).toEqual([])
  })

  it("given an empty database, when they have run, then every table has row-level security", async () => {
    const { rows } = await client.query<{ name: string; rls: boolean }>(
      `SELECT relname AS name, relrowsecurity AS rls FROM pg_class
       WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace`
    )

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.filter((table) => !table.rls)).toEqual([])
  })

  it("given one account, when the Supabase browser role reads the table, then it sees no rows", async () => {
    const rows = await client.transaction(async (tx) => {
      await tx.exec("SET LOCAL ROLE anon")
      return (await tx.query("SELECT * FROM accounts")).rows
    })

    expect(rows).toEqual([])
  })

  it("given one account, when the table owner reads the table, then it sees the account", async () => {
    const { rows } = await client.query("SELECT email FROM accounts")

    expect(rows).toEqual([{ email: "alice@example.com" }])
  })
})
