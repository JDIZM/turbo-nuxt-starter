import { defineConfig } from "vitepress"

export default defineConfig({
  lang: "en-GB",
  title: "Turbo Nuxt Starter",
  description: "A monorepo starter with Nuxt, Express, Supabase sign-in and Google Cloud Run.",
  outDir: "dist",
  cacheDir: "node_modules/.vitepress",
  head: [["link", { rel: "icon", type: "image/svg+xml", href: "/logo.svg" }]],
  markdown: {
    theme: { light: "github-light-high-contrast", dark: "github-dark-high-contrast" },
  },
  themeConfig: {
    logo: "/logo.svg",
    search: { provider: "local" },
    outline: "deep",
    socialLinks: [{ icon: "github", link: "https://github.com/JDIZM/turbo-nuxt-starter" }],
    sidebar: [
      {
        text: "Guide",
        items: [
          { text: "Get started", link: "/get-started" },
          { text: "Docker", link: "/docker" },
          { text: "Configuration", link: "/configuration" },
          { text: "Deploy to Cloud Run", link: "/deploy" },
        ],
      },
    ],
  },
})
