import { z } from "zod"

/**
 * Schema for validating UUID parameters
 */
export const UserParamsSchema = z.object({
  id: z.uuid("Invalid user ID format"),
})

/**
 * Schema for updating user account
 * No email: it belongs to Supabase Auth. Here a user could take the address of someone else.
 */
export const UpdateUserSchema = z.object({
  fullName: z.string().min(1).max(255),
})
