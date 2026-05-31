import { supabase } from '@/utils/supabase';

/** Supabase Realtime prefixes all channel topics with `realtime:` (see @supabase/realtime-js RealtimeClient.channel). */
export function supabaseRealtimeTopic(subtopic: string): string {
  return subtopic.startsWith('realtime:') ? subtopic : `realtime:${subtopic}`;
}

/** Remove an existing channel so a fresh `.on(postgres_changes)` binding can be attached (avoids stacked handlers). */
export async function removeSupabaseRealtimeChannelIfExists(subtopic: string): Promise<void> {
  const topic = supabaseRealtimeTopic(subtopic);
  const existing = supabase.getChannels().find((c) => c.topic === topic);
  if (existing) await supabase.removeChannel(existing);
}
