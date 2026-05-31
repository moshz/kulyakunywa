import { useEffect } from 'react';
import { supabase } from '@/utils/supabase';

/**
 * Postgres Changes use the Realtime JWT for RLS. Ensure logged-in staff sessions
 * push `access_token` to the Realtime socket (anon customers stay on anon JWT).
 */
export function RealtimeAuthBridge() {
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      supabase.realtime.setAuth(session?.access_token ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      supabase.realtime.setAuth(session?.access_token ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);
  return null;
}
