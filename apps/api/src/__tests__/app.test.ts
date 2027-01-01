import { randomUUID } from "node:crypto"
import { fileURLToPath } from "node:url"
import { PGlite } from "@electric-sql/pglite"
import * as schema from "db-schema"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import request from "supertest"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const ALICE = "11111111-1111-4111-8111-111111111111"
const BOB = "22222222-2222-4222-8222-222222222222"
const CAROL = "33333333-3333-4333-8333-333333333333"
const ALICE_TOKEN = "token-of-alice"

const { accounts } = schema
const db = drizzle(new PGlite(), { schema })
const logLines: string[] = []

vi.mock("db-schema/drizzle", () => ({ getDb: () => db }))

// The real logger with its real redaction, written to an array.
vi.mock("logger", async (importOriginal) => {
  const { createLogger } = await importOriginal<typeof import("logger")>()
  return { logger: createLogger({ level: "debug" }, { write: (line) => logLines.push(line) }) }
})

const signInClients: object[] = []

// Supabase Auth is the only fake. Alice is confirmed, and carol@example.com is free.
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    const auth = {
      getClaims: async (token: string) =>
        token === ALICE_TOKEN
          ? { data: { claims: { sub: ALICE } }, error: null }
          : { data: null, error: new Error("invalid token") },
      // With email confirmation on, Supabase answers a taken email with a made-up user.
      signUp: async ({ email }: { email: string }) => {
        const address = email.toLowerCase()
        const user =
          address === "carol@example.com"
            ? { id: CAROL, email: address, identities: [{ provider: "email" }] }
            : { id: randomUUID(), email: address, identities: [] }
        return { data: { user, session: null }, error: null }
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        signInClients.push(auth)
        return password === "correct-password"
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
          : { data: { user: null, session: null }, error: new Error("wrong password") }
      },
    }
    return { auth }
  },
}))

/** Each call starts a new app, so its rate limits start at zero. */
async function startApp(env: { NODE_ENV?: string; TRUST_PROXY?: string } = {}) {
  vi.resetModules()
  vi.stubEnv("SUPABASE_URL", "http://localhost:54321")
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "publishable-key")
  vi.stubEnv("TRUST_PROXY", env.TRUST_PROXY ?? "")
  vi.stubEnv("NODE_ENV", env.NODE_ENV ?? "test")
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

  it("given a signed-in user, when they rename another account, then its name stays", async () => {
    await request(await startApp())
      .patch(`/api/users/${BOB}`)
      .auth(ALICE_TOKEN, { type: "bearer" })
      .send({ fullName: "Not Bob" })

    const [bob] = (await db.select().from(accounts)).filter(({ uuid }) => uuid === BOB)
    expect(bob.fullName).toBe("Bob")
  })

  it("given a signed-in user, when they ask who they are, then they get their own account", async () => {
    const res = await request(await startApp())
      .get("/api/me")
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect(res.body.data).toMatchObject({ uuid: ALICE, email: "alice@example.com" })
  })

  it("given a signed-in user, when they delete another account, then it stays", async () => {
    await request(await startApp())
      .delete(`/api/users/${BOB}`)
      .auth(ALICE_TOKEN, { type: "bearer" })

    expect((await db.select().from(accounts)).map(({ uuid }) => uuid)).toContain(BOB)
  })
})

describe("sign-up", () => {
  const signUp = async (email: string) =>
    request(await startApp())
      .post("/api/auth/signup")
      .send({ email, password: "a-long-password", fullName: "Carol" })

  it("given a free email, when someone signs up twice before they confirm, then there is one account", async () => {
    await signUp("carol@example.com")
    const second = await signUp("carol@example.com")

    expect(second.status).toBe(201)
    expect((await db.select().from(accounts)).filter(({ uuid }) => uuid === CAROL)).toHaveLength(1)
  })

  it("given a taken email and a free one, when someone signs up twice with each, then all replies are the same", async () => {
    const replies = []
    for (const email of ["carol", "carol", "alice", "alice"]) {
      const { status, body } = await signUp(`${email}@example.com`)
      replies.push({ status, body })
    }

    expect(replies).toEqual(Array(4).fill(replies[0]))
  })

  it("given a taken email in capitals, when someone signs up with it, then no second account appears", async () => {
    await signUp("ALICE@example.com")

    expect(await db.select().from(accounts)).toHaveLength(2)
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

  it("given malformed JSON, when the API replies, then it is the caller's mistake and the password is not in the log", async () => {
    const res = await request(await startApp())
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":"alice@example.com","password":"typed-password",}')

    expect(res.status).toBe(400)
    expect(logLines.join("")).toContain("Invalid request")
    expect(logLines.join("")).not.toContain("typed-password")
  })

  it("given an address that cannot be decoded, when the API replies, then it is the caller's mistake", async () => {
    const res = await request(await startApp()).get("/api/users/%E0%A4%A")

    expect(res.status).toBe(400)
  })

  it("given two sign-ins, when they run, then each has its own Supabase client", async () => {
    const app = await startApp()
    signInClients.length = 0
    await signInFrom(app, "203.0.113.1")
    await signInFrom(app, "203.0.113.1")

    expect(new Set(signInClients).size).toBe(2)
  })
})

describe("security headers", () => {
  it("given development, when the docs page loads over http, then the browser is not told to use https", async () => {
    const app = await startApp({ NODE_ENV: "development" })

    const response = await request(app).get("/docs/").expect(200)

    const policy = response.headers["content-security-policy"]
    expect(policy).toContain("default-src 'self'")
    expect(policy).not.toContain("upgrade-insecure-requests")
  })

  it("given production, when the API replies, then the browser is told to use https", async () => {
    const app = await startApp({ NODE_ENV: "production" })

    const response = await request(app).get("/health").expect(200)

    expect(response.headers["content-security-policy"]).toContain("upgrade-insecure-requests")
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

  it("given one IPv6 connection, when it uses a new address each time, then the sixth sign-in is refused", async () => {
    const app = await startApp({ TRUST_PROXY: "1" })
    let status = 0
    for (let i = 1; i <= 6; i++) status = (await signInFrom(app, `2001:db8:1:1::${i}`)).status

    expect(status).toBe(429)
  })

  it("given a caller over the limit, when the health check runs, then it still answers", async () => {
    const app = await startApp()
    for (let i = 0; i <= 100; i++) await request(app).get("/api/users/nobody")

    expect((await request(app).get("/api/users/nobody")).status).toBe(429)
    expect((await request(app).get("/health")).status).toBe(200)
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
