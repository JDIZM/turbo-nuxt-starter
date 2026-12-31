import type { Request, Response } from "express"
import { apiResponse, HttpErrors, asyncHandler, HttpStatusCode } from "helpers"
import { logger } from "logger"
import { createAuthClient } from "../../services/supabase.ts"
import { createDbAccount } from "../accounts/accounts.methods.ts"
import type { User } from "@supabase/supabase-js"
import type { SignupRequestSchema, LoginRequestSchema } from "../../schemas/auth.ts"
import type { z } from "zod"

/**
 * Sign up with Supabase Auth
 * Exported for use in seed scripts
 */
export async function signUpWithSupabase(email: string, password: string): Promise<User | Error> {
  const { data, error } = await createAuthClient().auth.signUp({
    email,
    password,
  })

  if (error || !data?.user) {
    logger.error({ error }, "Unable to sign up with Supabase")
    return new Error("Unable to sign up")
  }

  return data.user
}

/**
 * POST /auth/signup
 * Create new user in Supabase Auth and sync to accounts table
 * NOTE: Request body is validated by validateRequest middleware
 */
export const signup = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  // Body is already validated by validateRequest middleware
  const { email, password, fullName } = req.body as z.infer<typeof SignupRequestSchema>

  // Create user in Supabase Auth
  const user = await signUpWithSupabase(email, password)

  if (!user || user instanceof Error) {
    // Don't expose the original error to the client (security risk)
    const error = HttpErrors.Unauthorized("Unable to sign up")
    const response = apiResponse.error(error)
    res.status(response.code).json(response)
    return
  }

  // For an email that is taken, Supabase returns a made-up user with no identities. Store nothing
  // and reply as usual, so that nobody can find out who has an account. The reply has no id: a
  // made-up user gets a new one each time, which would show that the email is taken.
  if (user.identities?.length !== 0) {
    await createDbAccount({
      uuid: user.id, // Use Supabase Auth UUID
      email: user.email ?? email,
      fullName,
    })
  }

  const response = apiResponse.success(HttpStatusCode.CREATED, {
    message: "Signup successful",
  })

  res.status(response.code).json(response)
})

/**
 * POST /auth/login
 * Sign in with Supabase Auth
 * Returns the tokens and the user's id and email, not the whole Supabase user
 * NOTE: Request body is validated by validateRequest middleware
 */
export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  // Body is already validated by validateRequest middleware
  const { email, password } = req.body as z.infer<typeof LoginRequestSchema>

  const { data, error } = await createAuthClient().auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    // Don't expose the original error to the client (security risk)
    logger.error({ error }, "Unable to sign in")
    const httpError = HttpErrors.Unauthorized("Invalid credentials")
    const response = apiResponse.error(httpError)
    res.status(response.code).json(response)
    return
  }

  const response = apiResponse.success(HttpStatusCode.OK, {
    user: { id: data.user.id, email: data.user.email },
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in,
    },
    message: "Sign in successful",
  })

  res.status(response.code).json(response)
})
