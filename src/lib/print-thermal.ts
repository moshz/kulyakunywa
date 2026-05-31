import { Order, OrderItem, TableTab } from "@/types/bar";

export interface HappyHourRule {
  enabled: boolean;
  /** 0-23 inclusive, applies the same days every week. */
  startHour: number;
  endHour: number;
  /** Discount % off applicable categories. */
  discountPercent: number;
  /** Optional category whitelist (e.g. ["Cocktails","Beer"]). Empty/undefined => all. */
  categories?: string[];
  label?: string; // e.g. "Sunset Hour"
}

export interface MembershipTier {
  id: string;
  name: string;            // e.g. "Gold", "VIP"
  discountPercent: number; // applied to subtotal
  color?: string;          // hex for badge
}

/**
 * Owner-configurable loyalty program. Lets each venue define its own
 * earn rates, category multipliers, redemption ratio, and reward tiers
 * — similar to real-world bar/restaurant POS systems (Toast, Square, Lightspeed).
 */
export interface LoyaltyEarnRule {
  id: string;
  /** Friendly name e.g. "Cocktails 2x", "Happy hour bonus" */
  name: string;
  /** Optional category match — empty/undefined => applies to all items. */
  category?: string; // DrinkCategory | "All"
  /** Optional specific drink ids that earn this rule. */
  drinkIds?: string[];
  /** Currency spent per 1 point (e.g. 1000 UGX => 1 point). */
  currencyPerPoint: number;
  /** Multiplier applied on top (e.g. 2 = double points). Default 1. */
  multiplier?: number;
  /** Optional time window (24h) e.g. happy-hour bonus 17-19. */
  startHour?: number;
  endHour?: number;
  enabled: boolean;
}

export interface LoyaltyRewardTier {
  id: string;
  /** Threshold of points required to unlock the reward. */
  pointsRequired: number;
  /** Friendly reward name e.g. "Free cocktail", "10% off next visit". */
  reward: string;
  /** Optional fixed discount value or free-item price covered (display/ops only). */
  valueCurrency?: number;
}

export interface LoyaltyConfig {
  enabled: boolean;
  /** Program label shown to customers e.g. "Sips Club". */
  programName?: string;
  /** Default earn rule when no per-category rule matches. */
  baseCurrencyPerPoint: number;
  /** Per-category / per-drink earning rules (evaluated first; first match wins). */
  earnRules: LoyaltyEarnRule[];
  /** Currency value of 1 redeemed point (e.g. 100 UGX per point). */
  redeemValuePerPoint: number;
  /** Minimum points required before a customer can redeem. */
  minRedeemPoints?: number;
  /** Reward thresholds (gamified ladder). */
  rewardTiers: LoyaltyRewardTier[];
  /** Bonus points given on signup. */
  signupBonus?: number;
  /** Bonus points on a customer's birthday. */
  birthdayBonus?: number;
  /** Points expire after N days of inactivity. 0/undefined => never. */
  expiryDays?: number;
}

export interface VenueProfile {
  name: string;
  /** Optional tagline shown under the name (e.g. "Cocktail Bar & Lounge") */
  tagline?: string;
  address?: string;
  phone?: string;
  taxId?: string; // VAT / TIN number
  /** Tax rate as percent, e.g. 18 for 18% VAT */
  taxRate?: number;
  /** Service charge as percent, e.g. 10 for 10% */
  serviceCharge?: number;
  /** Suggested tip percentages for tear-off slip */
  suggestedTips?: number[];
  footer?: string; // free-form thank-you / wifi / social
  /** Show 18+ alcohol responsibility notice */
  alcoholNotice?: boolean;
  /** Charge for a bottled-water service request. 0/undefined => free. */
  waterPrice?: number;
  /** Optional fee for "call waiter" (e.g. premium VIP service). 0/undefined => free. */
  waiterFee?: number;
  /** Display label for the chargeable water item on tabs / receipts. */
  waterLabel?: string;
  /** Cover charge per guest (auto-applied to bills when > 0). */
  coverCharge?: number;
  /** Minimum spend per guest before bill close. 0/undefined => disabled. */
  minSpendPerGuest?: number;
  /** Happy-hour pricing rule. */
  happyHour?: HappyHourRule;
  /** Configured membership tiers offering tab-level discounts. */
  membershipTiers?: MembershipTier[];
  /** Custom zone names available for tables (in addition to defaults). */
  customZones?: string[];
  /** Average prep time in minutes — shown as ETA badge to customers on PREPARING. */
  avgPrepTimeMinutes?: number;
  /** Enable loyalty points display for customers. */
  loyaltyEnabled?: boolean;
  /** Points earned per currency unit spent (e.g. 1 point per 1000 UGX). Default 1000. */
  loyaltyCurrencyPerPoint?: number;
  /** Custom, owner-configurable loyalty program rules. */
  loyalty?: LoyaltyConfig;
  /** Auto-send shift report at HH:MM each day. */
  shiftReportEnabled?: boolean;
  shiftReportAt?: string; // "23:00"
  /** MTN Mobile Money merchant/till number for customer payments */
  mtnMerchantCode?: string;
  /** Airtel Money merchant/till number for customer payments */
  airtelMerchantCode?: string;
  /** Customer QR ordering behaviour. */
  orderingSettings?: {
    allowSelfService: boolean;
    requireStaffConfirmation: boolean;
    showRunningTabToCustomer: boolean;
  };
}

export type PrintVariant =
  | "kitchen"   // bar/kitchen prep ticket — items + qty, NO money
  | "runner"    // server/runner ticket — items + qty + per-line price (no totals)
  | "receipt"   // single-order customer receipt
  | "bill"      // full tab bill (pre-payment) — itemised w/ tax/service
  | "final";    // final receipt after payment — adds payment + change

export interface PaymentInfo {
  method: "cash" | "card" | "mobile" | "split";
  tendered?: number;
  change?: number;
  /** For split payments — list of {method, amount} */
  splits?: { method: string; amount: number }[];
  reference?: string; // card last4, mobile txn id, etc.
}

export interface PrintTicketOptions {
  venue: VenueProfile;
  /** A single order — used for kitchen / runner / receipt. */
  order?: Order;
  /** A whole tab + all of its orders — used for bill / final. */
  tab?: TableTab;
  tabOrders?: Order[];
  /** Override the items/subtotal (used for split per-person bills). */
  overrideItems?: { name: string; quantity: number; price: number; notes?: string }[];
  formatPrice: (n: number) => string;
  variant: PrintVariant;
  serverName?: string;
  /** Optional note (e.g. "SPLIT 1 of 3 — Alice") */
  note?: string;
  /** Mark as REPRINT, COPY, or VOID */
  watermark?: "REPRINT" | "COPY" | "VOID";
  /** Optional tip / gratuity already added to bill */
  gratuity?: number;
  payment?: PaymentInfo;
  /** Discount applied (absolute amount). */
  discount?: { label: string; amount: number };
}

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Adaptive SVG barcode for 80mm thermal printers (≈64mm safe-print width).
 * Auto-tunes the number of bars based on text length so the rendered code
 * never overflows: short codes get a denser, taller layout; long codes
 * automatically fall back to a more compact, fewer-bars layout.
 *
 * preserveAspectRatio="none" + width:100% on the wrapper guarantees the
 * SVG always scales to the parent's width — no horizontal overflow ever.
 */
function svgBarcode(text: string): string {
  // Hash for deterministic widths (reprints match)
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }

  // Adaptive layout
  // Short id (≤6) → 56 bars at 36px tall.
  // Medium (7-10) → 44 bars at 34px (fewer bars so each remains legible).
  // Long (>10)    → 32 bars at 30px (compact fallback).
  const len = text.length;
  const layout =
    len <= 6  ? { bars: 56, height: 36, maxUnit: 3 }
  : len <= 10 ? { bars: 44, height: 34, maxUnit: 3 }
  :             { bars: 32, height: 30, maxUnit: 2 };

  const widths: number[] = [];
  let cursor = h;
  for (let i = 0; i < layout.bars; i++) {
    widths.push(1 + (cursor % layout.maxUnit));
    cursor = (cursor * 1103515245 + 12345) >>> 0;
  }
  const totalUnits = widths.reduce((a, b) => a + b, 0);
  const unit = 100 / totalUnits;
  let x = 0;
  const rects: string[] = [];
  widths.forEach((w, i) => {
    if (i % 2 === 0) {
      rects.push(`<rect x="${x.toFixed(3)}" y="0" width="${(w * unit).toFixed(3)}" height="${layout.height}" fill="#000"/>`);
    }
    x += w * unit;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 ${layout.height}" preserveAspectRatio="none" width="100%" height="${layout.height}">${rects.join("")}</svg>`;
}

function durationStr(fromIso: string, toIso = new Date().toISOString()) {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  const m = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}

interface AggregatedItem {
  name: string;
  quantity: number;
  price: number;
  notes?: string;
}

function aggregateOrders(orders: Order[]): AggregatedItem[] {
  const map = new Map<string, AggregatedItem>();
  orders
    .filter((o) => o.status !== "cancelled")
    .forEach((o) =>
      o.items.forEach((i: OrderItem) => {
        const key = `${i.drinkId}|${i.notes ?? ""}|${i.price}`;
        const existing = map.get(key);
        if (existing) existing.quantity += i.quantity;
        else map.set(key, { name: i.name, quantity: i.quantity, price: i.price, notes: i.notes });
      })
    );
  return Array.from(map.values());
}

/**
 * Open a print window styled for an 80mm thermal printer (72mm printable, monospace).
 * Auto-prints and closes — works with browser-driven thermal printer drivers.
 */
export function printThermalTicket(opts: PrintTicketOptions): boolean {
  const {
    venue, order, tab, tabOrders, overrideItems, formatPrice, variant,
    serverName, note, watermark, gratuity, payment, discount,
  } = opts;

  const w = window.open("", "_blank", "width=340,height=720");
  if (!w) return false;

  const now = new Date();
  const dateStr = now.toLocaleDateString();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const isBill = variant === "bill" || variant === "final";
  const showPrices = variant !== "kitchen";

  // Source items
  const items: AggregatedItem[] = overrideItems
    ? overrideItems
    : isBill && tabOrders
      ? aggregateOrders(tabOrders)
      : (order?.items ?? []).map((i) => ({ name: i.name, quantity: i.quantity, price: i.price, notes: i.notes }));

  const tableNum = order?.tableNumber ?? tab?.tableNumber ?? 0;
  const tabLetter = tab?.letter ?? "";
  const tableLabel = `T${tableNum}${tabLetter ? `·${tabLetter}` : ""}`;

  const orderNo = order?.id ? order.id.slice(-6).toUpperCase() : tab?.id.slice(-6).toUpperCase() ?? "------";
  const docNo = `${isBill ? "BILL" : variant === "kitchen" ? "KOT" : "RCT"}-${orderNo}`;

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const discountAmount = discount?.amount ?? 0;

  // Premium: cover charge & minimum-spend top-up (only on a true bill, not split overrides)
  const partySize = tab?.partySize ?? 1;
  const cover = isBill && !overrideItems && (venue.coverCharge ?? 0) > 0
    ? Math.round((venue.coverCharge ?? 0) * partySize)
    : 0;
  const minSpendTotal = (venue.minSpendPerGuest ?? 0) * partySize;
  const minSpendTopUp = isBill && !overrideItems && minSpendTotal > 0 && subtotal < minSpendTotal
    ? minSpendTotal - subtotal
    : 0;

  const taxableBase = Math.max(0, subtotal - discountAmount + cover + minSpendTopUp);
  const taxRate = venue.taxRate ?? 0;
  const serviceRate = venue.serviceCharge ?? 0;
  const taxAmount = isBill ? Math.round((taxableBase * taxRate) / 100) : 0;
  const serviceAmount = isBill ? Math.round((taxableBase * serviceRate) / 100) : 0;
  const tipAmount = gratuity ?? 0;
  const grandTotal = taxableBase + taxAmount + serviceAmount + tipAmount;

  const variantTitle: Record<PrintVariant, string> = {
    kitchen: "*** KITCHEN / BAR TICKET ***",
    runner:  "*** SERVER COPY ***",
    receipt: "*** ORDER RECEIPT ***",
    bill:    "*** GUEST CHECK ***",
    final:   "*** PAID RECEIPT ***",
  };

  const itemRows = items
    .map((i) => {
      const lineTotal = i.price * i.quantity;
      const left = `${String(i.quantity).padStart(2)}× ${escape(i.name)}`;
      const right = showPrices ? formatPrice(lineTotal) : "";
      const unit = showPrices && i.quantity > 1 ? `<div class="sub">@ ${formatPrice(i.price)}</div>` : "";
      const noteLine = i.notes ? `<div class="sub note">↳ ${escape(i.notes)}</div>` : "";
      return `<div class="row item"><span class="left">${left}</span><span class="right">${right}</span></div>${unit}${noteLine}`;
    })
    .join("");

  const totalsBlock = isBill
    ? `
      <div class="row"><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
      ${discount ? `<div class="row"><span>${escape(discount.label)}</span><span>-${formatPrice(discountAmount)}</span></div>` : ""}
      ${cover > 0 ? `<div class="row"><span>Cover charge (${partySize} × ${formatPrice(venue.coverCharge ?? 0)})</span><span>${formatPrice(cover)}</span></div>` : ""}
      ${minSpendTopUp > 0 ? `<div class="row"><span>Min-spend top-up</span><span>${formatPrice(minSpendTopUp)}</span></div>` : ""}
      ${serviceRate > 0 ? `<div class="row"><span>Service ${serviceRate}%</span><span>${formatPrice(serviceAmount)}</span></div>` : ""}
      ${taxRate > 0 ? `<div class="row"><span>VAT ${taxRate}%</span><span>${formatPrice(taxAmount)}</span></div>` : ""}
      ${tipAmount > 0 ? `<div class="row"><span>Gratuity</span><span>${formatPrice(tipAmount)}</span></div>` : ""}
      <div class="hr"></div>
      <div class="row total"><span>TOTAL</span><span>${formatPrice(grandTotal)}</span></div>
    `
    : variant === "receipt"
    ? `<div class="row total"><span>TOTAL</span><span>${formatPrice(subtotal)}</span></div>`
    : "";

  const paymentBlock = variant === "final" && payment
    ? `
      <div class="hr"></div>
      <div class="center bold">PAYMENT</div>
      ${payment.splits?.length
        ? payment.splits.map((s) => `<div class="row"><span>${escape(s.method.toUpperCase())}</span><span>${formatPrice(s.amount)}</span></div>`).join("")
        : `<div class="row"><span>${payment.method.toUpperCase()}${payment.reference ? ` · ${escape(payment.reference)}` : ""}</span><span>${formatPrice(payment.tendered ?? grandTotal)}</span></div>`}
      ${payment.method === "cash" && payment.tendered != null
        ? `<div class="row"><span>Tendered</span><span>${formatPrice(payment.tendered)}</span></div>
           <div class="row bold"><span>Change</span><span>${formatPrice(Math.max(0, payment.tendered - grandTotal))}</span></div>`
        : ""}
    `
    : "";

  const tipSlip = "";

  const alcoholNotice = venue.alcoholNotice && (variant === "bill" || variant === "final" || variant === "receipt")
    ? `<div class="center small muted">⚠ Drink responsibly. 18+ only. Do not drink &amp; drive.</div>`
    : "";

  const tabMeta = tab
    ? `
      <div class="row small"><span>Tab</span><span>${tableLabel} · ${tab.partySize ?? 1} guest${(tab.partySize ?? 1) > 1 ? "s" : ""}</span></div>
      <div class="row small"><span>Opened</span><span>${new Date(tab.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
      ${isBill ? `<div class="row small"><span>Duration</span><span>${durationStr(tab.openedAt, tab.closedAt ?? new Date().toISOString())}</span></div>` : ""}
    `
    : "";

  const html = `
<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escape(venue.name)} — ${docNo}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; }
  body {
    font-family: "Menlo", "Consolas", "Courier New", monospace;
    font-size: 12px;
    line-height: 1.4;
    width: 72mm;
    padding: 4mm 4mm 10mm;
    -webkit-font-smoothing: none;
    position: relative;
  }
  .center { text-align: center; }
  .right-align { text-align: right; }
  .bold { font-weight: 700; }
  .small { font-size: 10.5px; }
  .big { font-size: 16px; font-weight: 700; }
  .xl  { font-size: 24px; font-weight: 800; letter-spacing: 1px; line-height: 1.1; }
  .muted { color: #444; }
  .name { font-size: 18px; font-weight: 800; letter-spacing: 1px; }
  .hr { border-top: 1px solid #000; margin: 5px 0; }
  .hr.dashed { border-top: 1px dashed #000; }
  .row { display: flex; justify-content: space-between; gap: 6px; }
  .row.item { padding: 1px 0; }
  .row .left { white-space: pre-wrap; word-break: break-word; flex: 1; }
  .row .right { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .row.total { font-size: 16px; font-weight: 800; padding: 4px 0; border-top: 2px solid #000; border-bottom: 2px solid #000; margin-top: 2px; }
  .sub { font-size: 10px; color: #444; padding-left: 18px; }
  .sub.note { font-style: italic; }
  .badge {
    display: inline-block; border: 2px solid #000; padding: 2px 10px;
    font-weight: 800; margin-top: 4px; letter-spacing: 1px;
  }
  .barcode {
    width: 100%; max-width: 64mm;
    margin: 0 auto; padding: 4px 0 2px;
    line-height: 0;
    overflow: hidden;
  }
  .barcode-text {
    font-size: 11px; letter-spacing: 4px; text-align: center;
    word-break: break-all;
  }
  .watermark {
    position: fixed; top: 40%; left: 0; right: 0;
    text-align: center; font-size: 36px; font-weight: 900;
    color: rgba(0,0,0,0.15); transform: rotate(-18deg);
    letter-spacing: 4px; pointer-events: none;
  }
  @media print { body { width: 72mm; } }
</style>
</head>
<body>
  ${watermark ? `<div class="watermark">${watermark}</div>` : ""}

  <div class="center name">${escape(venue.name)}</div>
  ${venue.tagline ? `<div class="center small muted">${escape(venue.tagline)}</div>` : ""}
  ${venue.address ? `<div class="center small muted">${escape(venue.address)}</div>` : ""}
  ${venue.phone ? `<div class="center small muted">Tel: ${escape(venue.phone)}</div>` : ""}
  ${venue.taxId ? `<div class="center small muted">TIN: ${escape(venue.taxId)}</div>` : ""}

  <div class="hr"></div>
  <div class="center bold small">${variantTitle[variant]}</div>
  <div class="center xl">${tableLabel}</div>
  <div class="center"><span class="badge">${docNo}</span></div>
  ${note ? `<div class="center small bold">${escape(note)}</div>` : ""}

  <div class="hr"></div>
  <div class="row small"><span>Date</span><span>${dateStr}</span></div>
  <div class="row small"><span>Time</span><span>${timeStr}</span></div>
  ${serverName ? `<div class="row small"><span>Server</span><span>${escape(serverName)}</span></div>` : ""}
  ${tabMeta}

  <div class="hr"></div>
  ${showPrices ? `<div class="row small bold"><span>ITEM</span><span>AMOUNT</span></div>` : `<div class="row small bold"><span>QTY · ITEM</span><span></span></div>`}
  <div class="hr dashed"></div>
  ${itemRows || `<div class="center muted small">— no items —</div>`}
  <div class="hr dashed"></div>

  ${totalsBlock}
  ${paymentBlock}
  ${tipSlip}

  ${variant === "kitchen"
    ? `<div class="center bold big">PREPARE &amp; SERVE</div><div class="center muted small">Status: NEW · ${items.reduce((s, i) => s + i.quantity, 0)} item(s)</div>`
    : ""}

  <div class="hr"></div>
  <div class="barcode">${svgBarcode(orderNo)}</div>
  <div class="barcode-text">${escape(orderNo)}</div>

  ${alcoholNotice}
  ${venue.footer ? `<div class="hr dashed"></div><div class="center small">${escape(venue.footer)}</div>` : ""}

  <div class="hr dashed"></div>
  <div class="center small muted">${escape(venue.name)} · powered by Bar OS</div>
  <div class="center small muted">${dateStr} ${timeStr}</div>

  <script>
    window.onload = function () {
      setTimeout(function () {
        window.focus();
        window.print();
        setTimeout(function () { window.close(); }, 400);
      }, 120);
    };
  </script>
</body>
</html>`;

  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

/* ----------------------------------------------------------------------------
 * Split-bill helper — prints one Guest Check per person honoring the customer
 * supplied split (equal or by-item). Each person's bill is its own thermal job.
 * -------------------------------------------------------------------------- */

export interface SplitPrintOptions {
  venue: VenueProfile;
  tab: TableTab;
  tabOrders: Order[];
  formatPrice: (n: number) => string;
  serverName?: string;
  split: NonNullable<import("@/types/bar").ServiceRequest["split"]>;
  /** Sequential delay between print windows so the OS print queue can keep up. */
  staggerMs?: number;
}

export function printSplitBills(opts: SplitPrintOptions) {
  const { venue, tab, tabOrders, formatPrice, serverName, split, staggerMs = 350 } = opts;
  const people = Math.max(1, split.people);

  // Build per-person item lists
  const perPerson: { name: string; quantity: number; price: number; notes?: string }[][] =
    Array.from({ length: people }, () => []);

  if (split.mode === "equal") {
    // Aggregate everything, then divide qty across people. Round prices so totals add up.
    const agg = (() => {
      const map = new Map<string, { name: string; quantity: number; price: number }>();
      tabOrders
        .filter((o) => o.status !== "cancelled")
        .forEach((o) =>
          o.items.forEach((i) => {
            const k = `${i.name}|${i.price}`;
            const e = map.get(k);
            if (e) e.quantity += i.quantity;
            else map.set(k, { name: i.name, quantity: i.quantity, price: i.price });
          })
        );
      return Array.from(map.values());
    })();

    const grandTotal = agg.reduce((s, a) => s + a.price * a.quantity, 0);
    const sharePrice = Math.round(grandTotal / people);
    for (let p = 0; p < people; p++) {
      perPerson[p].push({
        name: `Equal share (1/${people} of tab)`,
        quantity: 1,
        price: sharePrice,
        notes: `${agg.reduce((s, a) => s + a.quantity, 0)} item(s) on tab`,
      });
    }
  } else {
    // by-item
    const grouped = new Map<number, Map<string, { name: string; quantity: number; price: number }>>();
    for (let p = 0; p < people; p++) grouped.set(p, new Map());
    (split.assignments ?? []).forEach((a) => {
      if (a.person == null || a.person < 0 || a.person >= people) return;
      const m = grouped.get(a.person)!;
      const k = `${a.name}|${a.price}`;
      const e = m.get(k);
      if (e) e.quantity += 1;
      else m.set(k, { name: a.name, quantity: 1, price: a.price });
    });
    for (let p = 0; p < people; p++) {
      perPerson[p] = Array.from(grouped.get(p)!.values());
    }
  }

  perPerson.forEach((items, idx) => {
    setTimeout(() => {
      printThermalTicket({
        venue,
        tab,
        tabOrders,
        overrideItems: items.length > 0 ? items : [{ name: "(no items assigned)", quantity: 0, price: 0 }],
        formatPrice,
        variant: "bill",
        serverName,
        note: `SPLIT ${idx + 1} of ${people} · ${split.mode === "equal" ? "equal share" : "by item"}`,
      });
    }, idx * staggerMs);
  });
}

/* ----------------------------------------------------------------------------
 * Shift X-Report — running totals for the current shift, with per-zone
 * breakdown (orders, covers, revenue). Prints clean on 80mm thermal paper.
 * -------------------------------------------------------------------------- */

export interface ShiftReportInput {
  venue: VenueProfile;
  formatPrice: (n: number) => string;
  currencyCode: string;
  /** All orders to include (already filtered to shift window). */
  orders: Order[];
  /** All tabs opened during the shift window. */
  tabs: TableTab[];
  /** Lookup table for zone resolution. */
  tableZoneById: Record<string, string>;
  /** Lookup category by drinkId for category breakdown. */
  drinkCategoryById: Record<string, string>;
  shiftLabel?: string; // e.g. "Today" or "Evening"
  serverName?: string;
}

export function printShiftReport(input: ShiftReportInput): boolean {
  const {
    venue, formatPrice, currencyCode, orders, tabs,
    tableZoneById, drinkCategoryById, shiftLabel = "Today", serverName,
  } = input;

  const w = window.open("", "_blank", "width=340,height=720");
  if (!w) return false;

  const liveOrders = orders.filter((o) => o.status !== "cancelled");
  const totalRevenue = liveOrders.reduce((s, o) => s + o.total, 0);
  const totalItems = liveOrders.reduce((s, o) => s + o.items.reduce((a, i) => a + i.quantity, 0), 0);
  const tabById = new Map(tabs.map((t) => [t.id, t]));
  const party = (tabId: string) => tabById.get(tabId)?.partySize ?? 1;
  const distinctTabIds = new Set(liveOrders.map((o) => o.tabId));
  const totalCovers = [...distinctTabIds].reduce((s, id) => s + party(id), 0);

  // ── Per-zone breakdown (covers counted once per tab per zone, from orders) ──
  type ZoneAgg = { orders: number; covers: number; revenue: number; items: number; tabsCounted: Set<string> };
  const byZone = new Map<string, ZoneAgg>();
  const ensureZone = (zone: string): ZoneAgg =>
    byZone.get(zone) ?? { orders: 0, covers: 0, revenue: 0, items: 0, tabsCounted: new Set() };

  liveOrders.forEach((o) => {
    const tabRow = tabById.get(o.tabId);
    const zone = tabRow
      ? (tableZoneById[tabRow.tableId] ?? "Other")
      : (tableZoneById[o.tableId] ?? "Other");
    const cur = ensureZone(zone);
    cur.orders += 1;
    cur.revenue += o.total;
    cur.items += o.items.reduce((a, i) => a + i.quantity, 0);
    if (!cur.tabsCounted.has(o.tabId)) {
      cur.tabsCounted.add(o.tabId);
      cur.covers += party(o.tabId);
    }
    byZone.set(zone, cur);
  });

  const zoneRows = Array.from(byZone.entries())
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .map(([zone, v]) => `
      <div class="zone">
        <div class="row bold"><span>${escape(zone)}</span><span>${formatPrice(v.revenue)}</span></div>
        <div class="row small muted">
          <span>${v.orders} order${v.orders === 1 ? "" : "s"} · ${v.items} item${v.items === 1 ? "" : "s"}</span>
          <span>${v.covers} cover${v.covers === 1 ? "" : "s"}</span>
        </div>
      </div>
    `).join("") || `<div class="center muted small">No zone activity yet</div>`;

  // ── Per-category breakdown ──
  const byCat = new Map<string, { qty: number; rev: number }>();
  liveOrders.forEach((o) => o.items.forEach((i) => {
    const cat = drinkCategoryById[i.drinkId] ?? "Other";
    const cur = byCat.get(cat) ?? { qty: 0, rev: 0 };
    cur.qty += i.quantity;
    cur.rev += i.price * i.quantity;
    byCat.set(cat, cur);
  }));
  const catRows = Array.from(byCat.entries())
    .sort((a, b) => b[1].rev - a[1].rev)
    .map(([cat, v]) => `<div class="row small"><span>${escape(cat)}</span><span>${v.qty} · ${formatPrice(v.rev)}</span></div>`)
    .join("") || `<div class="center muted small">No sales yet</div>`;

  const now = new Date();
  const docNo = `XRPT-${now.getTime().toString(36).toUpperCase().slice(-6)}`;

  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escape(venue.name)} — Shift X-Report</title>
    <style>
      @page { size: 80mm auto; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #fff; color: #000; }
      body { font-family: Menlo, Consolas, "Courier New", monospace; font-size: 12px; line-height: 1.4; width: 72mm; padding: 4mm 4mm 10mm; }
      .center { text-align: center; } .bold { font-weight: 700; } .small { font-size: 10.5px; }
      .name { font-size: 18px; font-weight: 800; letter-spacing: 1px; }
      .row { display: flex; justify-content: space-between; gap: 6px; padding: 1px 0; }
      .row span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .row span:first-child { white-space: pre-wrap; word-break: break-word; flex: 1; min-width: 0; }
      .row span:last-child { font-variant-numeric: tabular-nums; }
      .hr { border-top: 1px solid #000; margin: 6px 0; }
      .hr.dashed { border-top: 1px dashed #000; }
      .total { font-size: 16px; font-weight: 800; padding: 4px 0; border-top: 2px solid #000; border-bottom: 2px solid #000; margin-top: 4px; }
      .muted { color: #444; }
      .badge { display: inline-block; border: 2px solid #000; padding: 2px 10px; font-weight: 800; letter-spacing: 1px; }
      .zone { padding: 3px 0; border-bottom: 1px dotted #999; }
      .zone:last-child { border-bottom: 0; }
      .section-title { font-weight: 800; font-size: 11px; letter-spacing: 1.5px; padding: 3px 0; }
    </style></head><body>
    <div class="center name">${escape(venue.name)}</div>
    ${venue.tagline ? `<div class="center small muted">${escape(venue.tagline)}</div>` : ""}
    <div class="hr"></div>
    <div class="center bold small">*** SHIFT X-REPORT ***</div>
    <div class="center small muted">${escape(shiftLabel)} · read-only · non-fiscal</div>
    <div class="center"><span class="badge">${docNo}</span></div>
    <div class="hr"></div>
    <div class="row small"><span>Date</span><span>${now.toLocaleDateString()}</span></div>
    <div class="row small"><span>Printed</span><span>${now.toLocaleTimeString()}</span></div>
    ${serverName ? `<div class="row small"><span>By</span><span>${escape(serverName)}</span></div>` : ""}
    <div class="hr"></div>

    <div class="section-title">SHIFT TOTALS</div>
    <div class="row"><span>Tabs with sales</span><span>${distinctTabIds.size}</span></div>
    <div class="row"><span>Covers (guests)</span><span>${totalCovers}</span></div>
    <div class="row"><span>Orders</span><span>${liveOrders.length}</span></div>
    <div class="row"><span>Items sold</span><span>${totalItems}</span></div>

    <div class="hr dashed"></div>
    <div class="section-title">SALES BY ZONE</div>
    ${zoneRows}

    <div class="hr dashed"></div>
    <div class="section-title">SALES BY CATEGORY</div>
    ${catRows}

    <div class="hr"></div>
    <div class="row total"><span>GROSS</span><span>${formatPrice(totalRevenue)}</span></div>
    <div class="hr dashed"></div>
    <div class="center small muted">${escape(venue.name)} · ${escape(currencyCode)} · powered by Bar OS</div>
    <script>window.onload=function(){setTimeout(function(){window.focus();window.print();setTimeout(function(){window.close();},400);},120);}</script>
    </body></html>`);
  w.document.close();
  return true;
}
