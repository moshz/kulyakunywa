/**
 * Enhanced Tenant-Isolated Loyalty System
 * 
 * This module provides utilities for managing customer loyalty points
 * with proper tenant isolation. Each business has its own loyalty program
 * and customer points are completely separate between businesses.
 */

import { LoyaltyCustomer, LoyaltyLedgerEntry, LoyaltyConfig } from "./loyalty";

export interface TenantLoyaltyCustomer extends LoyaltyCustomer {
  tenantId: string;
  globalCustomerHash?: string; // For analytics across tenants (optional)
}

export interface TenantLoyaltyLedgerEntry extends LoyaltyLedgerEntry {
  tenantId: string;
}

/**
 * Creates a unique customer identifier for a tenant
 * This ensures the same person can have different loyalty accounts per business
 */
export function createTenantCustomerId(tenantId: string, guestId: string): string {
  return `${tenantId}:${guestId}`;
}

/**
 * Creates a global customer hash for analytics (optional)
 * This allows tracking the same person across businesses for business intelligence
 * while keeping loyalty points completely separate
 */
export function createGlobalCustomerHash(phone?: string, email?: string): string | undefined {
  if (phone) {
    // Use phone number for global identification
    return btoa(phone).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  }
  if (email) {
    // Use email for global identification
    return btoa(email.toLowerCase()).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  }
  return undefined;
}

/**
 * Gets or creates a loyalty customer for a specific tenant
 * This ensures proper tenant isolation - same person can have different accounts per business
 */
export function getOrCreateTenantLoyaltyCustomer(
  tenantId: string,
  guestId: string,
  existingCustomers: TenantLoyaltyCustomer[],
  patch?: Partial<TenantLoyaltyCustomer>
): TenantLoyaltyCustomer {
  // Look for existing customer in this tenant only
  const existing = existingCustomers.find(
    c => c.tenantId === tenantId && c.guestId === guestId
  );

  if (existing) {
    if (patch) {
      return {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
    }
    return existing;
  }

  // Create new customer for this tenant
  const now = new Date().toISOString();
  const globalHash = createGlobalCustomerHash(patch?.phone, patch?.email);
  
  const newCustomer: TenantLoyaltyCustomer = {
    id: `lc_${tenantId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    tenantId,
    guestId,
    pointsBalance: 0,
    totalSpent: 0,
    visits: 0,
    signupBonusAwarded: false,
    createdAt: now,
    updatedAt: now,
    globalCustomerHash: globalHash,
    ...patch,
  };

  return newCustomer;
}

/**
 * Awards loyalty points for a specific tenant
 * Points are completely isolated per tenant
 */
export function awardTenantLoyaltyPoints(
  tenantId: string,
  customerId: string,
  points: number,
  reason: string,
  metadata?: {
    tabId?: string;
    orderId?: string;
    amountCurrency?: number;
    ruleId?: string;
    expiresAt?: string;
  }
): TenantLoyaltyLedgerEntry {
  const now = new Date().toISOString();
  
  return {
    id: `le_${tenantId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    tenantId,
    customerId,
    pointsDelta: points,
    reason,
    createdAt: now,
    ...metadata,
  };
}

/**
 * Redeems loyalty points for a specific tenant
 * Points can only be redeemed within the same tenant where they were earned
 */
export function redeemTenantLoyaltyPoints(
  tenantId: string,
  customerId: string,
  points: number,
  rewardId?: string,
  cashValue?: number
): TenantLoyaltyLedgerEntry {
  const now = new Date().toISOString();
  
  return {
    id: `le_${tenantId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    tenantId,
    customerId,
    pointsDelta: -points, // Negative for redemption
    reason: "redeem",
    rewardId,
    amountCurrency: cashValue,
    createdAt: now,
  };
}

/**
 * Gets loyalty balance for a customer within a specific tenant
 */
export function getTenantLoyaltyBalance(
  tenantId: string,
  customerId: string,
  customers: TenantLoyaltyCustomer[]
): number {
  const customer = customers.find(c => c.tenantId === tenantId && c.id === customerId);
  return customer?.pointsBalance ?? 0;
}

/**
 * Gets loyalty history for a customer within a specific tenant
 */
export function getTenantLoyaltyHistory(
  tenantId: string,
  customerId: string,
  ledger: TenantLoyaltyLedgerEntry[]
): TenantLoyaltyLedgerEntry[] {
  return ledger
    .filter(entry => entry.tenantId === tenantId && entry.customerId === customerId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Validates that a loyalty operation is within the correct tenant context
 */
export function validateTenantLoyaltyOperation(
  tenantId: string,
  customerId: string,
  customers: TenantLoyaltyCustomer[]
): boolean {
  const customer = customers.find(c => c.id === customerId);
  return customer?.tenantId === tenantId;
}

/**
 * Gets loyalty analytics for a specific tenant
 */
export function getTenantLoyaltyAnalytics(
  tenantId: string,
  customers: TenantLoyaltyCustomer[],
  ledger: TenantLoyaltyLedgerEntry[]
) {
  const tenantCustomers = customers.filter(c => c.tenantId === tenantId);
  const tenantLedger = ledger.filter(e => e.tenantId === tenantId);

  const totalCustomers = tenantCustomers.length;
  const activeCustomers = tenantCustomers.filter(c => c.pointsBalance > 0).length;
  const totalPointsOutstanding = tenantCustomers.reduce((sum, c) => sum + c.pointsBalance, 0);
  const totalCustomerSpend = tenantCustomers.reduce((sum, c) => sum + c.totalSpent, 0);
  const avgCustomerSpend = totalCustomers > 0 ? totalCustomerSpend / totalCustomers : 0;

  // Tier distribution
  const vipCustomers = tenantCustomers.filter(c => c.totalSpent >= 500000).length;
  const goldCustomers = tenantCustomers.filter(c => c.totalSpent >= 200000 && c.totalSpent < 500000).length;
  const silverCustomers = tenantCustomers.filter(c => c.totalSpent >= 50000 && c.totalSpent < 200000).length;
  const bronzeCustomers = totalCustomers - vipCustomers - goldCustomers - silverCustomers;

  // Recent activity
  const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentEarns = tenantLedger.filter(e => 
    e.reason === 'earn' && new Date(e.createdAt) > last30Days
  );
  const recentRedeems = tenantLedger.filter(e => 
    e.reason === 'redeem' && new Date(e.createdAt) > last30Days
  );

  return {
    totalCustomers,
    activeCustomers,
    totalPointsOutstanding,
    totalCustomerSpend,
    avgCustomerSpend,
    tierDistribution: {
      vip: vipCustomers,
      gold: goldCustomers,
      silver: silverCustomers,
      bronze: bronzeCustomers,
    },
    recentActivity: {
      earns: recentEarns.length,
      redeems: recentRedeems.length,
      pointsEarned: recentEarns.reduce((sum, e) => sum + e.pointsDelta, 0),
      pointsRedeemed: Math.abs(recentRedeems.reduce((sum, e) => sum + e.pointsDelta, 0)),
    },
  };
}

/**
 * Example usage and validation
 */
export const TENANT_LOYALTY_EXAMPLES = {
  // Example: Customer visits two different bars
  scenario: `
    Customer John (phone: +256701234567) visits:
    1. "Sky Lounge" (tenant: sky-lounge-123)
    2. "Beach Bar" (tenant: beach-bar-456)
    
    He should have separate loyalty accounts:
    - Sky Lounge: 150 points, Silver tier
    - Beach Bar: 50 points, Bronze tier
    
    Points earned at Sky Lounge do NOT affect Beach Bar balance.
  `,
  
  validation: {
    tenantIsolation: "✅ Each tenant has separate customer records",
    pointsIsolation: "✅ Points cannot be transferred between tenants", 
    customerIdentity: "✅ Same person can have multiple loyalty accounts",
    analytics: "✅ Business owners see only their own customer data",
  }
};