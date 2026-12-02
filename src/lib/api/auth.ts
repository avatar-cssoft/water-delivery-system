
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../supabase'

export type CurrentUserProfile = {
  role: string
  department: string | null
}

export type CurrentAccountState =
  | { status: 'guest' }
  | { status: 'unverified' }
  | { status: 'incomplete' }
  | {
      status: 'complete'
      profile: CurrentUserProfile
    }

/**
 * Returns the signed-in user's role and department, or null when nobody is
 * signed in.
 */
export async function getCurrentUserProfile(
  client: SupabaseClient = supabase,
): Promise<CurrentUserProfile | null> {
  const {
    data: { user },
  } = await client.auth.getUser()

  if (!user) {
    return null
  }

  const { data, error } = await client
    .from('profiles')
    .select('role, department')
    .eq('id', user.id)
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return data as CurrentUserProfile
}

/**
 * Returns the signed-in user's role, or null when nobody is signed in.
 */
export async function getCurrentUserRole(
  client: SupabaseClient = supabase,
): Promise<string | null> {
  const profile = await getCurrentUserProfile(client)
  return profile?.role ?? null
}

/**
 * Determines whether the current user is a guest,
 * unverified, incomplete, or has a completed account.
 */
export async function getCurrentAccountState(
  client: SupabaseClient = supabase,
): Promise<CurrentAccountState> {
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser()

  if (authError) {
    if (authError.name === 'AuthSessionMissingError') {
      return { status: 'guest' }
    }

    throw new Error(authError.message)
  }

  if (!user) {
    return { status: 'guest' }
  }

  if (!user.email_confirmed_at) {
    return { status: 'unverified' }
  }

  const { data, error } = await client
    .from('profiles')
    .select('role, department')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    return { status: 'incomplete' }
  }

  return {
    status: 'complete',
    profile: data as CurrentUserProfile,
  }
}
