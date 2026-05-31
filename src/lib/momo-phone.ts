export type MomoProvider = 'mtn' | 'airtel';

/** Normalize to Uganda MSISDN: 256XXXXXXXXX (12 digits after country code). */
export function formatUgandaMsisdn(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('256') && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return `256${digits.slice(1, 10)}`;
  }
  if (digits.length === 9) {
    return `256${digits}`;
  }
  if (digits.length >= 12) {
    return digits.slice(-12);
  }
  return digits;
}

/** Airtel Open API expects local MSISDN without country code (9 digits). */
export function msisdnForAirtelApi(formatted256: string): string {
  if (formatted256.startsWith('256')) return formatted256.slice(3);
  return formatted256;
}

export function isValidUgandaMsisdn(formatted256: string): boolean {
  return /^256[0-9]{9}$/.test(formatted256);
}

/** Heuristic network hint from number prefix (UG). */
export function detectMomoProviderFromPhone(formatted256: string): MomoProvider | null {
  if (!isValidUgandaMsisdn(formatted256)) return null;
  const local = formatted256.slice(3);
  const mtnPrefixes = ['77', '78', '76', '39', '79'];
  const airtelPrefixes = ['70', '75', '74', '20'];
  if (mtnPrefixes.some((p) => local.startsWith(p))) return 'mtn';
  if (airtelPrefixes.some((p) => local.startsWith(p))) return 'airtel';
  return null;
}

export function providerLabel(provider: MomoProvider): string {
  return provider === 'mtn' ? 'MTN Mobile Money' : 'Airtel Money';
}
