<img src="apps/docs/public/logo.svg" alt="" width="96">

# Turbo Nuxt Starter

A monorepo starter: one repository that holds a Nuxt 4 website, an Express API and the packages they share. Turborepo runs the tasks and pnpm manages the packages.

It is for developers who want a working example of a TypeScript monorepo with Vue. Clone it, keep the parts you need and delete the rest.

**Status:** public, as an example. It runs on your computer and in Docker. The Google Cloud files are optional, and nobody has tried them on a live project yet.

## What is in it

| Part                 | What it gives you                                                               |
| -------------------- | ------------------------------------------------------------------------------- |
| Website              | Nuxt 4 and Vue 3, with Tailwind CSS and Pinia                                   |
| API                  | Express, with sign-up, sign-in and account routes, rate limits and OpenAPI docs |
| Database and sign-in | PostgreSQL through Drizzle, with migrations. Supabase handles the accounts      |
| Component library    | Shared Vue components in `packages/ui`, shown in Storybook                      |
| Shared packages      | Types, small functions, a logger and the database tables                        |
| Docs site            | VitePress, in `apps/docs`                                                       |
| Plain Vue app        | A small Vite app that uses the same components                                  |
| Delivery             | A Dockerfile for each app, GitHub Actions, and Terraform for Google Cloud Run   |

## Quick start

You need [Node.js](https://nodejs.org/) 22 (22.22.3 or later) or 24 (24.15 or later), [Docker](https://docs.docker.com/get-docker/) and the [Supabase command line tool](https://supabase.com/docs/guides/local-development/cli/getting-started). You do not need a Supabase account.

1. Get the code. Then install it and start Supabase:

   ```bash
   git clone https://github.com/JDIZM/turbo-nuxt-starter.git
   cd turbo-nuxt-starter
   corepack enable
   pnpm run setup
   ```

2. Run `supabase status -o env`. Copy the `PUBLISHABLE_KEY` value into `SUPABASE_PUBLISHABLE_KEY` in `.env`.

3. Create the tables, then start the apps:

   ```bash
   pnpm --filter db-schema run migrate
   pnpm dev
   ```

Open http://localhost:3001. The dashboard should show the API as "Online".

[Get started](apps/docs/get-started.md) has the other addresses, test accounts and fixes for common problems.

## Good to know before you start

- The API needs Supabase for sign-in. To work on the database alone, run `supabase stop`, then `pnpm docker:db`.
- The website and the API read different `.env` files. [Configuration](apps/docs/configuration.md) lists the main settings and where each goes.
- pnpm waits 24 hours before it installs a new package version, and it blocks install scripts that are not on a list. This guards against bad releases. Both settings are in `pnpm-workspace.yaml`.

## Guides

The guides are Markdown files. You can read them here, or as a site at http://localhost:3003 while `pnpm dev` runs.

- [Get started](apps/docs/get-started.md)
- [Docker](apps/docs/docker.md)
- [Configuration](apps/docs/configuration.md)
- [Deploy to Cloud Run](apps/docs/deploy.md)

## Everyday commands

| Command                            | What it does                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| `pnpm dev`                         | Starts every app                                                                  |
| `pnpm --filter nuxt dev`           | Starts one app. Use its folder name in `apps`                                     |
| `pnpm build`                       | Builds every app                                                                  |
| `pnpm test:unit`                   | Runs the unit tests                                                               |
| `pnpm lint:check`, `pnpm lint`     | Finds code problems, or fixes them                                                |
| `pnpm format:check`, `pnpm format` | Checks the code format, or fixes it                                               |
| `pnpm typecheck`                   | Checks the types                                                                  |
| `pnpm docker:dev`                  | Starts the apps in containers. Read the [Docker guide](apps/docs/docker.md) first |

## Licence

[MIT](LICENSE)
