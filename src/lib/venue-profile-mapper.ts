import type { VenueProfile } from '@/lib/print-thermal';

export interface OrderingSettings {
  allowSelfService: boolean;
  requireStaffConfirmation: boolean;
  showRunningTabToCustomer: boolean;
}

export const DEFAULT_ORDERING_SETTINGS: OrderingSettings = {
  allowSelfService: true,
  requireStaffConfirmation: false,
  showRunningTabToCustomer: true,
};

export interface DatabaseVenueProfile {
  tenant_id: string;
  name: string;
  tagline?: string | null;
  address?: string | null;
  phone?: string | null;
  tax_id?: string | null;
  tax_rate?: number | null;
  service_charge?: number | null;
  suggested_tips?: number[] | null;
  footer?: string | null;
  alcohol_notice?: boolean | null;
  water_price?: number | null;
  waiter_fee?: number | null;
  water_label?: string | null;
  cover_charge?: number | null;
  min_spend_per_guest?: number | null;
  happy_hour?: VenueProfile['happyHour'] | null;
  membership_tiers?: VenueProfile['membershipTiers'] | null;
  custom_zones?: string[] | null;
  avg_prep_time_minutes?: number | null;
  loyalty?: VenueProfile['loyalty'] | null;
  shift_report_enabled?: boolean | null;
  shift_report_at?: string | null;
  ordering_settings?: Partial<OrderingSettings> | null;
  mtn_merchant_code?: string | null;
  airtel_merchant_code?: string | null;
  updated_at?: string;
}

function parseOrderingSettings(raw: unknown): OrderingSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ORDERING_SETTINGS };
  const o = raw as Record<string, unknown>;
  return {
    allowSelfService: o.allowSelfService !== false,
    requireStaffConfirmation: o.requireStaffConfirmation === true,
    showRunningTabToCustomer: o.showRunningTabToCustomer !== false,
  };
}

export function mapDatabaseVenueProfile(row: DatabaseVenueProfile): VenueProfile {
  const loyalty = row.loyalty ?? undefined;
  return {
    name: row.name ?? 'Bar',
    tagline: row.tagline ?? undefined,
    address: row.address ?? undefined,
    phone: row.phone ?? undefined,
    taxId: row.tax_id ?? undefined,
    taxRate: row.tax_rate != null ? Number(row.tax_rate) : undefined,
    serviceCharge: row.service_charge != null ? Number(row.service_charge) : undefined,
    suggestedTips: row.suggested_tips ?? undefined,
    footer: row.footer ?? undefined,
    alcoholNotice: row.alcohol_notice ?? true,
    waterPrice: row.water_price != null ? Number(row.water_price) : 0,
    waiterFee: row.waiter_fee != null ? Number(row.waiter_fee) : 0,
    waterLabel: row.water_label ?? undefined,
    coverCharge: row.cover_charge != null ? Number(row.cover_charge) : 0,
    minSpendPerGuest: row.min_spend_per_guest != null ? Number(row.min_spend_per_guest) : 0,
    happyHour: row.happy_hour ?? undefined,
    membershipTiers: row.membership_tiers ?? [],
    customZones: row.custom_zones ?? [],
    avgPrepTimeMinutes: row.avg_prep_time_minutes ?? undefined,
    loyaltyEnabled: loyalty?.enabled ?? false,
    loyalty,
    shiftReportEnabled: row.shift_report_enabled ?? false,
    shiftReportAt: row.shift_report_at ?? undefined,
    orderingSettings: parseOrderingSettings(row.ordering_settings),
    mtnMerchantCode: row.mtn_merchant_code ?? undefined,
    airtelMerchantCode: row.airtel_merchant_code ?? undefined,
  };
}

export function mapVenueProfileToDatabase(
  tenantId: string,
  profile: VenueProfile,
  venueName?: string
): Record<string, unknown> {
  const name = venueName?.trim() || profile.name?.trim() || 'Bar';
  return {
    tenant_id: tenantId,
    name,
    tagline: profile.tagline ?? null,
    address: profile.address ?? null,
    phone: profile.phone ?? null,
    tax_id: profile.taxId ?? null,
    tax_rate: profile.taxRate ?? 0,
    service_charge: profile.serviceCharge ?? 0,
    suggested_tips: profile.suggestedTips ?? [10, 15, 20],
    footer: profile.footer ?? null,
    alcohol_notice: profile.alcoholNotice ?? true,
    water_price: profile.waterPrice ?? 0,
    waiter_fee: profile.waiterFee ?? 0,
    water_label: profile.waterLabel ?? 'Bottled water (500ml)',
    cover_charge: profile.coverCharge ?? 0,
    min_spend_per_guest: profile.minSpendPerGuest ?? 0,
    happy_hour: profile.happyHour ?? null,
    membership_tiers: profile.membershipTiers ?? [],
    custom_zones: profile.customZones ?? [],
    avg_prep_time_minutes: profile.avgPrepTimeMinutes ?? 5,
    loyalty: profile.loyalty ?? null,
    shift_report_enabled: profile.shiftReportEnabled ?? false,
    shift_report_at: profile.shiftReportAt ?? null,
    ordering_settings: profile.orderingSettings ?? DEFAULT_ORDERING_SETTINGS,
    mtn_merchant_code: profile.mtnMerchantCode?.trim() || null,
    airtel_merchant_code: profile.airtelMerchantCode?.trim() || null,
    updated_at: new Date().toISOString(),
  };
}

export function defaultVenueProfile(venueName: string): VenueProfile {
  return mapDatabaseVenueProfile({
    tenant_id: '',
    name: venueName,
    tagline: 'Cocktail Bar & Lounge',
    tax_rate: 18,
    service_charge: 10,
    suggested_tips: [10, 15, 20],
    footer: 'Thank you — please come again!',
    alcohol_notice: true,
    water_price: 0,
    waiter_fee: 0,
    water_label: 'Bottled water (500ml)',
    cover_charge: 0,
    min_spend_per_guest: 0,
    happy_hour: {
      enabled: false,
      startHour: 17,
      endHour: 19,
      discountPercent: 20,
      categories: ['Cocktails', 'Beer'],
      label: 'Happy Hour',
    },
    membership_tiers: [],
    custom_zones: [],
    ordering_settings: DEFAULT_ORDERING_SETTINGS,
  });
}
