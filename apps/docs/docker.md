# Docker

You can run the apps in containers instead of with `pnpm dev`. Supabase still runs on your computer, so [start it and fill in `.env`](./get-started.md) first.

There are three Compose files:

| File                     | Command            | Use it to                                        |
| ------------------------ | ------------------ | ------------------------------------------------ |
| `docker-compose.dev.yml` | `pnpm docker:dev`  | Work on the code. Pages reload when you save     |
| `docker-compose.yml`     | `pnpm docker:prod` | Try the production images before you deploy      |
| `docker-compose.db.yml`  | `pnpm docker:db`   | Run a plain PostgreSQL database without Supabase |

The plain database has no sign-in, so the API still needs Supabase values. It uses the same port as Supabase. Run only one of them at a time: `supabase stop` stops Supabase, and `pnpm docker:down` stops the plain database.

## Let containers reach Supabase

Inside a container, `localhost` means the container. Change these two values in `.env` while you use Docker:

```bash
SUPABASE_URL=http://host.docker.internal:54321
DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:54322/postgres
```

Change them back before you use `pnpm dev`.

## Change the ports

If a port is taken, set another one in `.env`:

| Setting          | App       | Default |
| ---------------- | --------- | ------- |
| `NUXT_PORT`      | Website   | 3001    |
| `API_PORT`       | API       | 3002    |
| `DOCS_PORT`      | This site | 3003    |
| `STORYBOOK_PORT` | Storybook | 6006    |
| `VITE_PORT`      | Vue app   | 3000    |

The website and the API must know each other's address. For example, to use ports 13001 and 13002:

```bash
NUXT_PORT=13001
API_PORT=13002
NUXT_PUBLIC_API_BASE=http://localhost:13002
CORS_ORIGIN=http://localhost:13001
```

These ports are for Docker. `pnpm dev` changes only the API port.

## Useful commands

| Command                  | What it does                                        |
| ------------------------ | --------------------------------------------------- |
| `pnpm docker:dev:detach` | Starts the development containers in the background |
| `pnpm docker:logs`       | Shows their logs                                    |
| `pnpm docker:down`       | Stops the development containers and plain database |
| `pnpm docker:reset`      | Stops them and deletes the plain database's data    |
| `docker compose down`    | Stops the production containers                     |
