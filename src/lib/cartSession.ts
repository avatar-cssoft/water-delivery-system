import { setCartOwner } from './cart'
import { supabase } from './supabase'

/** The signed-in user's id from the session Supabase keeps in localStorage, if any. */
function storedUserId(): string | null {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (!key || !/^sb-.+-auth-token$/.test(key)) continue
      const id = (JSON.parse(localStorage.getItem(key) ?? 'null') as { user?: { id?: unknown } } | null)?.user?.id
      if (typeof id === 'string') return id
    }
  } catch {
    // An unreadable session just means a guest cart until Supabase reports the user.
  }
  return null
}

/** Points the cart at the signed-in customer, and back at the guest cart on sign-out. */
export function startCartSession(): void {
  setCartOwner(storedUserId())
  supabase.auth.onAuthStateChange((_event, session) => {
    setCartOwner(session?.user.id ?? null)
  })
}
