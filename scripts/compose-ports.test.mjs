import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { test } from "node:test"

// Render only. No Docker daemon, project .env or live credentials are needed.
function render(file, ports) {
  const args = ["compose", "--env-file", "/dev/null", "-f", file, "config", "--format", "json"]
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    SUPABASE_AUTH_JWT_SECRET: "fixture",
    ...ports,
  }
  return JSON.parse(execFileSync("docker", args, { env })).services
}

for (const file of ["docker-compose.yml", "docker-compose.dev.yml"]) {
  const ports = { API_PORT: "13002", NUXT_PORT: "13001", NITRO_PORT: "13004", DOCUS_PORT: "13003" }
  const services = render(file, ports)
  for (const [name, key] of Object.entries({
    api: "API_PORT",
    nuxt: "NUXT_PORT",
    ...(file === "docker-compose.yml" ? { nitro: "NITRO_PORT" } : { docus: "DOCUS_PORT" }),
  })) {
    test(`${file} publishes a custom ${name} port without moving the container listener`, () => {
      const service = services[name]
      const [port] = service.ports
      assert.equal(port.published, ports[key])
      assert.equal(service.environment[name === "api" ? "API_PORT" : "PORT"], String(port.target))
    })
  }
  test(`${file} separates the container network from the default browser address`, () => {
    const { nuxt } = render(file, {})
    assert.equal(nuxt.environment.NUXT_API_BASE, "http://api:3002")
    assert.equal(nuxt.environment.NUXT_PUBLIC_API_BASE, "http://localhost:3002")
  })
  test(`${file} gives the browser the published API address`, () => {
    assert.equal(services.nuxt.environment.NUXT_PUBLIC_API_BASE, "http://localhost:13002")
    assert.ok(services.api.environment.CORS_ORIGIN.split(",").includes("http://localhost:13001"))
  })
  test(`${file} links the dashboard to the published docs and Storybook ports`, () => {
    const { nuxt, docus, storybook } = render(file, { DOCS_PORT: "14003", STORYBOOK_PORT: "16006" })
    assert.equal(docus.ports[0].published, "14003")
    assert.equal(nuxt.environment.NUXT_PUBLIC_DOCS_URL, "http://localhost:14003")
    assert.equal(storybook.ports[0].published, "16006")
    assert.equal(nuxt.environment.NUXT_PUBLIC_STORYBOOK_URL, "http://localhost:16006")
  })
  test(`${file} keeps explicit origins for a reverse proxy`, () => {
    const custom = render(file, {
      ...ports,
      NUXT_PUBLIC_API_BASE: "https://api.example.org",
      CORS_ORIGIN: "https://app.example.org",
    })
    assert.equal(custom.nuxt.environment.NUXT_PUBLIC_API_BASE, "https://api.example.org")
    assert.equal(custom.api.environment.CORS_ORIGIN, "https://app.example.org")
  })
}
