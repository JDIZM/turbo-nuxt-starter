import { fileURLToPath } from "node:url"
import { PGlite } from "@electric-sql/pglite"
import { accounts } from "db-schema"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import request from "supertest"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const ALICE = "11111111-1111-4111-8111-111111111111"
const BOB = "22222222-2222-4222-8222-222222222222"
const ALICE_TOKEN = "token-of-alice"

const db = drizzle(new PGlite())
const logLines: string[] = []

vi.mock("db-schema/drizzle", () => ({ getDb: () => db }))

// The real logger with its real redaction, written to an array.
vi.mock("logger", async (importOriginal) => {
  const { createLogger } = await importOriginal<typeof import("logger")>()
  return { logger: createLogger({ level: "debug" }, { write: (line) => logLines.push(line) }) }
})

// Supabase Auth is the only fake: it knows one user.
vi.mock("../services/supabase.ts", () => ({
  supabase: {
    auth: {
      getClaims: async (token: string) =>
        token === ALICE_TOKEN
          ? { data: { claims: { sub: ALICE } }, error: null }
          : { data: null, error: new Error("invalid token") },
    },
  },
  createAuthClient: () => ({
    auth: {
      signInWithPassword: async ({ email, password }: { email: string; password: string }) =>
        password === "correct-password"
          ? {
              data: {
                user: { id: ALICE, email, app_metadata: { provider: "email" }, identities: [] },
                session: {
                  access_token: ALICE_TOKEN,
                  refresh_token: "refresh-of-alice",
                  expires_in: 3600,
                  user: { id: ALICE },
                },
              },
              error: null,
            }
          : { data: { user: null, session: null }, error: new Error("wrong password") },
    },
  }),
}))

/** Each call starts a new app, so its rate limits start at zero. */
async function startApp(env: { TRUST_PROXY?: string } = {}) {
  vi.resetModules()
  vi.stubEnv("SUPABASE_URL", "http://localhost:54321")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "publishable-key")
  vi.stubEnv("TRUST_PROXY", env.TRUST_PROXY ?? "")
  const { app } = await import("../app.ts")
  return app
}

const signInFrom = (app: Awaited<ReturnType<typeof startApp>>, forwardedFor: string) =>
  request(app)
    .post("/api/auth/login")
    .set("X-Forwarded-For", forwardedFor)
    .send({ email: "alice@example.com", password: "wrong-password" })

beforeAll(async () => {
  const migrationsFolder = fileURLToPath(
    new URL("../../../../packages/db-schema/drizzle", import.meta.url)
  )
  await migrate(db, { migrationsFolder })
})

beforeEach(async () => {
  logLines.length = 0
  await db.delete(accounts)
  await db.insert(accounts).values([
    { uuid: ALICE, email: "alice@example.com", fullName: "Alice" },
    { uuid: BOB, email: "bob@example.com", fullName: "Bob" },
  ])
})

describe("account access", () => {
  it("given a signed-in user, when they ask for the user list, then there is no such route", async () => {
    const res = await request(await startApp())
      .get("/api/users")
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect(res.status).toBe(404)
  })

  it("given no token, when someone reads an account, then they get 401", async () => {
    const res = await request(await startApp()).get(`/api/users/${ALICE}`)

    expect(res.status).toBe(401)
  })

  it("given a signed-in user, when they read another account, then they get 403 and no data", async () => {
    const res = await request(await startApp())
      .get(`/api/users/${BOB}`)
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect(res.status).toBe(403)
    expect(res.text).not.toContain("bob@example.com")
  })

  it("given a signed-in user, when they read their own account, then they get it", async () => {
    const res = await request(await startApp())
      .get(`/api/users/${ALICE}`)
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect(res.body.data.user).toMatchObject({ uuid: ALICE, email: "alice@example.com" })
  })

  it("given a signed-in user, when they send a new email with their name, then only the name changes", async () => {
    await request(await startApp())
      .patch(`/api/users/${ALICE}`)
      .auth(ALICE_TOKEN, { type: "bearer" })
      .send({ fullName: "Alice Smith", email: "someone-else@example.com" })

    const [alice] = (await db.select().from(accounts)).filter(({ uuid }) => uuid === ALICE)
    expect(alice).toMatchObject({ fullName: "Alice Smith", email: "alice@example.com" })
  })

  it("given a signed-in user, when they delete another account, then it stays", async () => {
    await request(await startApp())
      .delete(`/api/users/${BOB}`)
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect((await db.select().from(accounts)).map(({ uuid }) => uuid)).toContain(BOB)
  })
})

describe("secrets", () => {
  it("given debug logging, when a request carries a token and a cookie, then neither is in the log", async () => {
    await request(await startApp())
      .get("/api/me")
      .auth(ALICE_TOKEN, { type: "bearer" })
      .set("Cookie", "session=cookie-secret")

    const log = logLines.join("")
    expect(log).toContain('"authorization":"[REDACTED]"') // The request was logged.
    expect(log).not.toContain(ALICE_TOKEN)
    expect(log).not.toContain("cookie-secret")
  })

  it("given a correct password, when the user signs in, then the reply holds only the fields they need", async () => {
    const res = await request(await startApp())
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "correct-password" })

    expect(res.body.data).toEqual({
      user: { id: ALICE, email: "alice@example.com" },
      session: {
        access_token: ALICE_TOKEN,
        refresh_token: "refresh-of-alice",
        expires_in: 3600,
      },
      message: "Sign in successful",
    })
  })

  it("given a query that fails, when the API replies, then the SQL stays in the log", async () => {
    vi.spyOn(db, "select").mockImplementationOnce(() => {
      throw new Error("Failed query: select email from accounts")
    })

    const res = await request(await startApp())
      .get(`/api/users/${ALICE}`)
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect(res.status).toBe(500)
    expect(res.text).not.toContain("Failed query")
    expect(logLines.join("")).toContain("Failed query")
  })

  it("given malformed JSON, when the API replies, then it is the caller's mistake", async () => {
    const res = await request(await startApp())
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad")

    expect(res.status).toBe(400)
  })
})

describe("rate limits", () => {
  it("given one trusted proxy, when six clients sign in, then none is refused", async () => {
    const app = await startApp({ TRUST_PROXY: "1" })
    const statuses = []
    for (let i = 1; i <= 6; i++) statuses.push((await signInFrom(app, `203.0.113.${i}`)).status)

    expect(statuses).toEqual(Array(6).fill(401))
  })

  it("given one trusted proxy, when one client invents an address each time, then the sixth sign-in is refused", async () => {
    const app = await startApp({ TRUST_PROXY: "1" })
    let status = 0
    for (let i = 1; i <= 6; i++) {
      status = (await signInFrom(app, `198.51.100.${i}, 203.0.113.1`)).status
    }

    expect(status).toBe(429)
  })

  it("given no trusted proxy, when one client invents an address each time, then the sixth sign-in is refused", async () => {
    const app = await startApp()
    let status = 0
    for (let i = 1; i <= 6; i++) status = (await signInFrom(app, `203.0.113.${i}`)).status

    expect(status).toBe(429)
  })

  it("given TRUST_PROXY=true, when the API starts, then it refuses to start", async () => {
    await expect(startApp({ TRUST_PROXY: "true" })).rejects.toThrow(
      "Configuration validation failed"
    )
  })
})
