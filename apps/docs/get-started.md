# Get started

## Before you start

Install these tools:

- [Node.js](https://nodejs.org/) 22 (22.22.3 or later) or 24 (24.15 or later). Newer versions do not include `corepack`, so run `npm install -g corepack` first if you use one
- [Docker](https://docs.docker.com/get-docker/), and start it
- The [Supabase command line tool](https://supabase.com/docs/guides/local-development/cli/getting-started)

Supabase gives you the database and sign-in on your own computer. You do not need a Supabase account.

## Install

```bash
git clone https://github.com/JDIZM/turbo-nuxt-starter.git
cd turbo-nuxt-starter
corepack enable
pnpm run setup
```

`corepack enable` gives you the pnpm version that this project uses. The setup script installs the packages, creates `.env` and starts Supabase.

## Add your Supabase values

Show the values:

```bash
supabase status -o env
```

Copy the `PUBLISHABLE_KEY` value into `SUPABASE_PUBLISHABLE_KEY` in `.env`. The other values in `.env` already match local Supabase.

If your version of the tool shows only `ANON_KEY`, put it in `SUPABASE_ANON_KEY` and delete the `SUPABASE_PUBLISHABLE_KEY` line.

## Create the tables

```bash
pnpm --filter db-schema run migrate
```

This command does not read the root `.env`. It uses the local database unless your shell, or a `packages/db-schema/.env` file that you made, sets `DATABASE_URL`. Check that first if you work with more than one database.

## Start the apps

```bash
pnpm dev
```

| App                | Address                      |
| ------------------ | ---------------------------- |
| Website            | `http://localhost:3001`      |
| API                | `http://localhost:3002`      |
| API reference      | `http://localhost:3002/docs` |
| This site          | `http://localhost:3003`      |
| Storybook          | `http://localhost:6006`      |
| Vue app            | `http://localhost:3000`      |
| Supabase dashboard | `http://localhost:54323`     |

To start one app, name it: `pnpm --filter nuxt dev`.

The API reference is off when `NODE_ENV` is `production`.

To add three test accounts, run `pnpm --filter api run seed`.

When you finish, press Ctrl+C to stop the apps, and run `supabase stop` to stop Supabase. Your data stays. Run `supabase start` to use it again.

## Try sign-in

Create an account, then sign in:

```bash
curl -X POST http://localhost:3002/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"sam@example.com","password":"a-long-password","fullName":"Sam"}'

curl -X POST http://localhost:3002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"sam@example.com","password":"a-long-password"}'
```

The second reply has an `access_token`. Send it to read your own account:

```bash
curl http://localhost:3002/api/me -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

The API allows five sign-up or sign-in calls every 15 minutes from one address. Restart it to start the count again.

## Change the database

1. Edit `packages/db-schema/src/schema.ts`. End each table with `.enableRLS()`. Supabase also serves these tables on its own public API, and this call closes them there.
2. Create the migration: `pnpm --filter db-schema run migrate:create`
3. Read the new file in `packages/db-schema/drizzle/`, then commit it.
4. Apply it: `pnpm --filter db-schema run migrate`

## Check your work

```bash
pnpm lint:check
pnpm format:check
pnpm typecheck
pnpm test:unit
pnpm build
```

GitHub runs the same checks on each pull request.

## If something fails

| What you see                                            | What to do                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------- |
| The API stops and lists missing settings                | Add the Supabase values to `.env`                             |
| `address already in use` or `port is already allocated` | Find the program with `lsof -i :3002`, then stop it           |
| Supabase cannot start on port 54322                     | Another database uses the port. Run `pnpm docker:down`        |
| `relation already exists` when you migrate              | See [Upgrade from an older copy](#upgrade-from-an-older-copy) |
| Type errors about `useHead` or other Nuxt names         | Run `pnpm turbo prepare`, which creates the Nuxt types        |

## Upgrade from an older copy

Older copies made the tables with `migrate:push`, so `migrate` stops because they already exist.

**To start again with an empty local database**, run `supabase db reset`. If you use the plain database, run `pnpm docker:reset` and then `pnpm docker:db`. Then run `migrate` again.

**To keep your data**, let `migrate` stop once, then run this SQL, for example in the SQL editor of the Supabase dashboard. It closes the table on Supabase's public API and records the first migration as done. Then run `migrate` again.

```sql
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
VALUES ('0000_create_accounts', 1798707858389);
```
