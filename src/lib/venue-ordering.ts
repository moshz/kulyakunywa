import type { VenueProfile } from '@/lib/print-thermal';
import { DEFAULT_ORDERING_SETTINGS } from '@/lib/venue-profile-mapper';

export function getOrderingSettings(profile: VenueProfile | null | undefined) {
  return profile?.orderingSettings ?? DEFAULT_ORDERING_SETTINGS;
}
