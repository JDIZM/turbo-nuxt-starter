# Configuration

Settings live in `.env` files. Git ignores these files, so secrets stay on your computer. Each has an `.env.example` file that you can copy.

## Which file each part reads

| Part               | What it reads                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| API                | The root `.env`, then `apps/api/.env`. If both set a value, the root value wins                                         |
| Website            | `apps/nuxt/.env` only                                                                                                   |
| Docker Compose     | The root `.env`                                                                                                         |
| Migration commands | `DATABASE_URL` from your shell, then `packages/db-schema/.env` if you create one. If neither is set, the local database |
| Seed command       | The same files as the API                                                                                               |
| Cloud Run          | No file. Terraform sets the values, and Secret Manager holds the secrets                                                |

The migration and seed commands can use different databases. If you put a hosted `DATABASE_URL` in the root `.env`, the seed command writes to the hosted database, but the migration commands still change the local one.

## API

| Setting                    | Needed         | What it does                                                                                                           |
| -------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`             | Yes            | The PostgreSQL address: `postgresql://USER:PASSWORD@HOST:PORT/DATABASE`. Encode special characters                     |
| `SUPABASE_URL`             | Yes            | The address of your Supabase project                                                                                   |
| `SUPABASE_PUBLISHABLE_KEY` | One of the two | The public Supabase key                                                                                                |
| `SUPABASE_ANON_KEY`        | One of the two | The older kind of public key. The API uses it only if the publishable key is empty                                     |
| `SUPABASE_SECRET_KEY`      | No             | The API does not use it yet. Keep it for admin tasks that you add. It gives full access, so never send it to a browser |
| `CORS_ORIGIN`              | In production  | The website addresses that may call the API, with commas between them. The default is the local website                |
| `TRUST_PROXY`              | Behind a proxy | How many proxies stand in front of the API. Cloud Run is `1`. Without it, all visitors share one rate limit            |
| `API_PORT`                 | No             | The port. The default is 3002                                                                                          |
| `LOG_LEVEL`                | No             | How much to log: `debug`, `info`, `warn` or `error`. The default is `info`                                             |

## Website

| Setting                     | What it does                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `NUXT_PUBLIC_API_BASE`      | The API address that the browser uses. The default is `http://localhost:3002`                                  |
| `NUXT_API_BASE`             | The API address that the website's server uses, if it is different. Compose sets it to `http://api:3002`       |
| `NUXT_API_SECRET`           | A secret that the website's server can send to the API. The API does not check it yet, so you can leave it out |
| `NUXT_PUBLIC_DOCS_URL`      | Where the documentation link goes                                                                              |
| `NUXT_PUBLIC_STORYBOOK_URL` | Where the Storybook link goes                                                                                  |

> [!WARNING]
> Anyone can read a setting that starts with `NUXT_PUBLIC_`. Never put a secret in one.

## Plain database

`docker-compose.db.yml` reads `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB`. If you change one, change `DATABASE_URL` too.
