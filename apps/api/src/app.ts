import { config } from "./config.ts" // First: it loads .env. In the build, the logger still reads LOG_LEVEL before this.
import express from "express"
import cors from "cors"
import helmet from "helmet"
import cookieParser from "cookie-parser"
import { randomUUID } from "node:crypto"
import { router } from "./routes/index.ts"
import { setupSwagger } from "./docs/swagger.ts"
import { errorHandler } from "./middleware/errorHandler.ts"
import { standardRateLimit } from "./middleware/rateLimiter.ts"
import type { Request, Response } from "express"
import { apiResponse, HttpErrors } from "helpers"
import { logger } from "logger"
import { pinoHttp } from "pino-http"

export const app = express()

// How many proxies to trust for the client address. Rate limits count by that address.
// false, not 0: express-rate-limit warns about an unexpected X-Forwarded-For only when it is false.
app.set("trust proxy", config.trustProxy || false)

// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Safari also applies this to http://localhost, which leaves /docs blank. null removes it.
        upgradeInsecureRequests: config.env === "production" ? [] : null,
      },
    },
  })
)

// Cookie parser middleware
app.use(cookieParser())

// CORS configuration - supports single origin or multiple origins
app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
  })
)

// Before the rate limit: health checks must not be refused or use up a caller's quota.
app.get("/health", (req, res) => {
  const response = apiResponse.success(200, {
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  })
  res.status(response.code).json(response)
})

// Apply standard rate limiting to every route below
app.use(standardRateLimit)

// Body parsing middleware
app.use(express.json({ limit: "10mb" }))
app.use(express.urlencoded({ extended: true, limit: "10mb" }))

// Request logging middleware
app.use(
  pinoHttp({
    logger,
    genReqId: (req: Request) => req.headers["x-request-id"] || randomUUID(),
    customLogLevel: (_req: Request, res: Response, err?: Error) => {
      if (res.statusCode >= 500 || err) {
        return "error"
      } else if (res.statusCode >= 400) {
        return "warn"
      }
      return "info"
    },
  })
)

// Setup Swagger/OpenAPI documentation
setupSwagger(app)

// Routes
app.use("/api", router)

// 404 handler
app.use("*", (req, res) => {
  const error = HttpErrors.NotFound("Route")
  const response = apiResponse.error(error)
  res.status(response.code).json(response)
})

// Global error handling middleware (must be last)
app.use(errorHandler)
