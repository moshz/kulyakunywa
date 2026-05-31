/**
 * Tenant-scoped customer QR URLs.
 * Every code embeds slug + id so anonymous scans resolve the correct venue menu.
 */

export type VenueSeatKind = "venue" | "table" | "room";

export interface VenueQrTenantContext {
  tenantId: string;
  tenantSlug: string;
}

function tenantQuery(ctx: VenueQrTenantContext): string {
  const params = new URLSearchParams();
  params.set("tenant", ctx.tenantSlug);
  params.set("tenantId", ctx.tenantId);
  return params.toString();
}

/** Build a full customer URL for a venue seat or the venue picker. */
export function buildVenueQrUrl(
  baseUrl: string,
  kind: VenueSeatKind,
  seatId: string | null,
  ctx: VenueQrTenantContext
): string {
  const q = tenantQuery(ctx);
  const origin = baseUrl.replace(/\/$/, "");

  switch (kind) {
    case "venue":
      return `${origin}/scan?${q}`;
    case "room":
      if (!seatId) throw new Error("room id required");
      return `${origin}/r/${seatId}?${q}`;
    case "table":
    default:
      if (!seatId) throw new Error("table id required");
      return `${origin}/t/${seatId}?${q}`;
  }
}

export function buildTableQrUrl(
  baseUrl: string,
  tableId: string,
  ctx: VenueQrTenantContext
): string {
  return buildVenueQrUrl(baseUrl, "table", tableId, ctx);
}

export function buildRoomQrUrl(
  baseUrl: string,
  roomId: string,
  ctx: VenueQrTenantContext
): string {
  return buildVenueQrUrl(baseUrl, "room", roomId, ctx);
}

export function buildVenuePickerQrUrl(
  baseUrl: string,
  ctx: VenueQrTenantContext
): string {
  return buildVenueQrUrl(baseUrl, "venue", null, ctx);
}

export function buildRoomPickerQrUrl(
  baseUrl: string,
  ctx: VenueQrTenantContext
): string {
  const q = tenantQuery(ctx);
  const origin = baseUrl.replace(/\/$/, "");
  return `${origin}/rooms?${q}`;
}
