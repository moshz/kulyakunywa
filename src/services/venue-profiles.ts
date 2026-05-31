import { supabase } from '@/utils/supabase';
import type { VenueProfile } from '@/lib/print-thermal';
import {
  mapDatabaseVenueProfile,
  mapVenueProfileToDatabase,
  defaultVenueProfile,
  type DatabaseVenueProfile,
} from '@/lib/venue-profile-mapper';

export class VenueProfilesService {
  static async getProfile(tenantId: string, fallbackName = 'Bar'): Promise<VenueProfile> {
    const { data, error } = await supabase
      .from('venue_profiles')
      .select('*')
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching venue profile:', error);
      throw new Error(`Failed to load venue settings: ${error.message}`);
    }

    if (!data) {
      return defaultVenueProfile(fallbackName);
    }

    return mapDatabaseVenueProfile(data as DatabaseVenueProfile);
  }

  static async upsertProfile(
    tenantId: string,
    profile: VenueProfile,
    venueName?: string
  ): Promise<VenueProfile> {
    const payload = mapVenueProfileToDatabase(tenantId, profile, venueName);

    const { data, error } = await supabase
      .from('venue_profiles')
      .upsert(payload, { onConflict: 'tenant_id' })
      .select()
      .single();

    if (error) {
      console.error('Error saving venue profile:', error);
      throw new Error(`Failed to save venue settings: ${error.message}`);
    }

    const displayName = venueName?.trim() || profile.name;
    if (displayName) {
      const { error: tenantError } = await supabase
        .from('tenants')
        .update({ name: displayName })
        .eq('id', tenantId);

      if (tenantError) {
        console.error('Error syncing tenant name:', tenantError);
      }
    }

    return mapDatabaseVenueProfile(data as DatabaseVenueProfile);
  }
}
