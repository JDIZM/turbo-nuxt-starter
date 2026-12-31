# Turbo Nuxt Starter

This is a monorepo starter: one repository that holds a Nuxt 4 website, an Express API and the packages they share. Sign-in and the database run on Supabase. The apps can run on your computer, in Docker, or on Google Cloud Run.

- [Get started](./get-started.md) installs the project and opens the website.
- [Docker](./docker.md) runs the apps in containers.
- [Configuration](./configuration.md) lists the main settings and the file each belongs in.
- [Deploy to Cloud Run](./deploy.md) puts the project on Google Cloud.

## What is in it

| Folder               | What it holds                                    |
| -------------------- | ------------------------------------------------ |
| `apps/nuxt`          | The website                                      |
| `apps/api`           | The Express API, with sign-in and account routes |
| `apps/docs`          | This documentation site                          |
| `apps/storybook`     | A page for each shared component                 |
| `apps/vite`          | A small Vue app that uses the same components    |
| `packages/ui`        | The shared Vue components                        |
| `packages/db-schema` | The database tables and migrations               |
| `packages/api-types` | The request and response types                   |
| `packages/helpers`   | Small shared functions                           |
| `packages/logger`    | The logger, which hides tokens and cookies       |
| `infra/terraform`    | The Google Cloud setup                           |

Delete the apps you do not need. No package depends on an app.
