import { app } from "./app.ts"
import { config } from "./config.ts"

const { port } = config

app.listen(port, () => {
  console.log(`🚀 API server running at http://localhost:${port}`)
  console.log(`📋 Health check: http://localhost:${port}/health`)
  if (process.env.NODE_ENV !== "production") {
    console.log(`📚 API docs: http://localhost:${port}/docs`)
    console.log(`📄 OpenAPI spec: http://localhost:${port}/openapi.json`)
  }
})
