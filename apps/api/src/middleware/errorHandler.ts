import type { NextFunction, Request, Response } from "express"
import { ErrorCode, HttpError, HttpErrors, apiResponse, type HttpStatusCodeType } from "helpers"
import { logger } from "logger"

/**
 * Global error handling middleware
 * Catches all errors thrown in the application and returns standardized error responses
 *
 * @example
 * // In server.ts (must be last middleware):
 * app.use(errorHandler)
 */
export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // The body parser marks a client mistake (malformed JSON, a body too large) with expose and a 4xx
  // status. Express gives a path it cannot decode a URIError with status 400.
  const { status = 500, expose, type } = err as { status?: number; expose?: boolean; type?: string }
  const isClientMistake =
    !(err instanceof HttpError) && (expose || err instanceof URIError) && status < 500

  if (isClientMistake) {
    // Not the error itself: the body parser puts the raw request in it, passwords included.
    logger.warn({ status, type }, "Invalid request")
  } else {
    logger.error({ err }, "Unhandled error")
  }

  // Optional: Integrate with Sentry for error tracking
  // import * as Sentry from "@sentry/node"
  // if (!isClientMistake) Sentry.captureException(err)

  let httpError: HttpError
  if (err instanceof HttpError) {
    httpError = err
  } else if (isClientMistake) {
    httpError = new HttpError(
      status as HttpStatusCodeType,
      "Invalid request",
      ErrorCode.INVALID_INPUT
    )
  } else {
    // Any other message can hold a failed query with its values, so it stays in the log.
    httpError = HttpErrors.InternalError()
  }

  const response = apiResponse.error(httpError)

  res.status(response.code).send(response)
}
