/** Device-persistent guest id */
export const GUEST_KEY = "bar-os:guest-id";

export function getOrCreateGuestId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = localStorage.getItem(GUEST_KEY);
    if (!id) {
      id = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GUEST_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

export interface CustomerSessionRecord {
  tenantId: string;
  guestId: string;
  tableId: string;
  roomId?: string;
  tabId: string;
  updatedAt: string;
}

const sessionKey = (tenantId: string, guestId: string) =>
  `bar-os:customer-session:${tenantId}:${guestId}`;

export function readCustomerSession(
  tenantId: string,
  guestId: string
): CustomerSessionRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(sessionKey(tenantId, guestId));
    if (!raw) return null;
    return JSON.parse(raw) as CustomerSessionRecord;
  } catch {
    return null;
  }
}

export function writeCustomerSession(record: CustomerSessionRecord) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(sessionKey(record.tenantId, record.guestId), JSON.stringify(record));
  } catch {
    /* noop */
  }
}

export function clearCustomerSession(tenantId: string, guestId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(sessionKey(tenantId, guestId));
  } catch {
    /* noop */
  }
}
