
import { useEffect, useState } from 'react'
import { getCurrentAccountState } from '../lib/api/auth'
import { supabase } from '../lib/supabase'

type NavRole =
  | 'checking'
  | 'guest'
  | 'unverified'
  | 'incomplete'
  | 'customer'
  | 'employee'
  | 'admin'
  | 'signed-in'
  | 'error'

type NavIdentity = {
  role: NavRole
  department: string | null
}

function toNavRole(role: string): NavRole {
  if (role === 'admin') return 'admin'
  if (role === 'employee' || role === 'rider') return 'employee'
  if (role === 'user' || role === 'customer') return 'customer'

  return 'signed-in'
}

export function useNavRole() {
  const [identity, setIdentity] = useState<NavIdentity>({
    role: 'checking',
    department: null,
  })

  useEffect(() => {
    let cancelled = false
    let latestRequest = 0

    const loadRole = (showChecking = true) => {
      if (cancelled) return

      const request = ++latestRequest

      if (showChecking) {
        setIdentity({
          role: 'checking',
          department: null,
        })
      }

      getCurrentAccountState()
        .then((account) => {
          if (cancelled || request !== latestRequest) {
            return
          }

          if (account.status === 'complete') {
            setIdentity({
              role: toNavRole(account.profile.role),
              department: account.profile.department,
            })
          } else {
            setIdentity({
              role: account.status,
              department: null,
            })
          }
        })
        .catch((error) => {
          if (!cancelled && request === latestRequest) {
            console.error('Failed to check account status:', error)

            setIdentity({
              role: 'error',
              department: null,
            })
          }
        })
    }

    loadRole()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'USER_UPDATED') {
        // Refresh account information without interrupting active forms.
        setTimeout(() => loadRole(false), 0)
      } else if (
        event === 'SIGNED_IN' ||
        event === 'SIGNED_OUT'
      ) {
        // Recheck the account when the authentication session changes.
        setTimeout(() => loadRole(true), 0)
      }
    })

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [])

  return identity
}
