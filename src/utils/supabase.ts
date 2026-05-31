import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      heartbeatIntervalMs: 15000,
    },
  },
})

/** WebSocket close code 1000 = Normal Closure (expected, the client auto-reconnects). */
export function isSocketNormalClose(err: unknown): boolean {
  if (err instanceof Error && err.message.includes('socket closed: 1000')) return true
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: number }).code === 1000
  )
    return true
  return false
}
