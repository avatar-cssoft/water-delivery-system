import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl) {
  throw new Error(
    'Missing VITE_SUPABASE_URL. Copy .env.example to .env.local and set it.',
  )
}
if (supabaseUrl.includes('/rest/v1')) {
  throw new Error(
    'VITE_SUPABASE_URL must be the project root (https://<ref>.supabase.co) without /rest/v1. See .env.example.',
  )
}
if (!supabasePublishableKey) {
  throw new Error(
    'Missing VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local and set it.',
  )
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey)
