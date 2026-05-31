const LOYALTY_PHONE_PREFIX = "bar-os:loyalty-phone";
const LOYALTY_PHONE_SKIP_PREFIX = "bar-os:loyalty-phone-skipped";

/**
 * Normalize phone number by removing all non-digit characters
 */
function normalizePhone(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Format phone number for Uganda: +256 XXX XXX XXX
 */
export function formatUgandaPhone(value: string): string {
  const digits = normalizePhone(value);
  
  // Handle Uganda numbers (start with 0 or 256)
  if (digits.startsWith("0")) {
    const withoutZero = digits.substring(1);
    if (withoutZero.length >= 9) {
      const areaCode = withoutZero.substring(0, 3);
      const firstPart = withoutZero.substring(3, 6);
      const secondPart = withoutZero.substring(6, 9);
      return `+256 ${areaCode} ${firstPart} ${secondPart}`;
    }
  } else if (digits.startsWith("256")) {
    const without256 = digits.substring(3);
    if (without256.length >= 9) {
      const areaCode = without256.substring(0, 3);
      const firstPart = without256.substring(3, 6);
      const secondPart = without256.substring(6, 9);
      return `+256 ${areaCode} ${firstPart} ${secondPart}`;
    }
  }
  
  // Return original if can't format
  return value;
}

/**
 * Validate Uganda phone number
 * Accepts formats: +256 XXX XXX XXX, 0XXXXXXXXX, 256XXXXXXXXX
 */
export function validateUgandaPhone(value: string): { valid: boolean; error?: string } {
  const digits = normalizePhone(value);
  
  if (!digits) {
    return { valid: false, error: "Phone number is required" };
  }
  
  // Check if it's a Uganda number
  let ugandaDigits = digits;
  if (digits.startsWith("0")) {
    ugandaDigits = digits.substring(1);
  } else if (digits.startsWith("256")) {
    ugandaDigits = digits.substring(3);
  } else {
    return { valid: false, error: "Please enter a valid Uganda phone number (e.g., +256 700 000 000 or 0700 000 000)" };
  }
  
  // Uganda phone numbers should be 9 digits after country code
  if (ugandaDigits.length !== 9) {
    return { valid: false, error: "Uganda phone numbers must have 9 digits (e.g., 700 000 000)" };
  }
  
  // Check if it starts with valid Uganda mobile prefixes
  const validPrefixes = ["70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "39", "41"];
  const prefix = ugandaDigits.substring(0, 2);
  if (!validPrefixes.includes(prefix)) {
    return { valid: false, error: "Invalid Uganda mobile prefix. Valid prefixes: 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 39, 41" };
  }
  
  return { valid: true };
}

/**
 * Format phone number as user types (for input field)
 */
export function formatPhoneInput(value: string): string {
  const digits = normalizePhone(value);
  
  // Don't format if empty
  if (!digits) return value;
  
  // Handle Uganda numbers starting with 0
  if (digits.startsWith("0") && digits.length <= 10) {
    if (digits.length <= 4) return digits;
    if (digits.length <= 7) return `${digits.substring(0, 4)} ${digits.substring(4)}`;
    return `${digits.substring(0, 4)} ${digits.substring(4, 7)} ${digits.substring(7)}`;
  }
  
  // Handle Uganda numbers starting with 256
  if (digits.startsWith("256") && digits.length <= 13) {
    if (digits.length <= 4) return digits;
    if (digits.length <= 7) return `${digits.substring(0, 4)} ${digits.substring(4)}`;
    if (digits.length <= 10) return `${digits.substring(0, 4)} ${digits.substring(4, 7)} ${digits.substring(7)}`;
    return `${digits.substring(0, 4)} ${digits.substring(4, 7)} ${digits.substring(7, 10)} ${digits.substring(10)}`;
  }
  
  // Return as-is for other formats
  return value;
}

export function getLoyaltyPhoneKey(tenantId: string, guestId: string) {
  return `${LOYALTY_PHONE_PREFIX}:${tenantId}:${guestId}`;
}

export function getLoyaltyPhoneSkipKey(tenantId: string, guestId: string) {
  return `${LOYALTY_PHONE_SKIP_PREFIX}:${tenantId}:${guestId}`;
}

export function saveLoyaltyPhone(tenantId: string, guestId: string, phone: string): { success: boolean; error?: string } {
  if (typeof window === "undefined") {
    return { success: false, error: "Cannot save phone in server environment" };
  }
  
  // Validate phone before saving
  const validation = validateUgandaPhone(phone);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }
  
  // Format and save
  const formatted = formatUgandaPhone(phone);
  if (!formatted) {
    return { success: false, error: "Failed to format phone number" };
  }
  
  try {
    localStorage.setItem(getLoyaltyPhoneKey(tenantId, guestId), formatted);
    return { success: true };
  } catch (error) {
    return { success: false, error: "Failed to save phone number" };
  }
}

export function hasLoyaltyPhone(tenantId: string, guestId: string) {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem(getLoyaltyPhoneKey(tenantId, guestId)));
}

export function getLoyaltyPhone(tenantId: string, guestId: string) {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(getLoyaltyPhoneKey(tenantId, guestId)) ?? "";
}

export function skipLoyaltyPhonePrompt(tenantId: string, guestId: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(getLoyaltyPhoneSkipKey(tenantId, guestId), "1");
}

export function shouldPromptForLoyaltyPhone(tenantId: string, guestId: string) {
  if (typeof window === "undefined") return false;
  return !localStorage.getItem(getLoyaltyPhoneKey(tenantId, guestId)) &&
    !localStorage.getItem(getLoyaltyPhoneSkipKey(tenantId, guestId));
}
