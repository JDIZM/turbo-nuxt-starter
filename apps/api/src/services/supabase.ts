import { createClient } from "@supabase/supabase-js"
import { config } from "../config.ts"

/**
 * A new client for each sign-up or sign-in. A client keeps the session it receives in memory, so a
 * shared one would mix sessions, and its automatic refresh would use up the user's refresh token.
 */
export const createAuthClient = () =>
  createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

/**
 * Shared client, only for getClaims: it takes the token as an argument and stores no session.
 */
export const supabase = createAuthClient()
