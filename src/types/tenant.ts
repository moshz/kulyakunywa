export type Role = "admin" | "manager" | "bartender" | "waiter" | "cashier" | "super_admin";
export type TenantRole = Exclude<Role, "super_admin">;
export type AuthProvider = "email" | "google";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  manager: "Manager",
  bartender: "Bartender",
  waiter: "Waiter / Waitress",
  cashier: "Cashier",
  super_admin: "Super Admin",
};

// Roles that can edit the floor plan / tenant settings / invite staff
export const MANAGEMENT_ROLES: TenantRole[] = ["admin", "manager"];

export interface User {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
  authProvider: AuthProvider;
  emailVerified: boolean;
  createdAt: string;
  lastSignInAt?: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  logo?: string;
  businessEmail?: string;
  phone?: string;
  createdByUserId: string;
  createdAt: string;
}

export interface Branch {
  id: string;
  tenantId: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  isMainBranch: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MemberStatus = "active" | "off";

export interface Member {
  id: string;
  tenantId: string;
  userId: string;
  email: string;
  name: string;
  role: TenantRole;
  status: MemberStatus;
  shift?: "Morning" | "Evening" | "Night";
  phone?: string;
  joinedAt: string;
}

export type InvitationStatus = "pending" | "accepted" | "declined" | "revoked" | "expired";

export interface Invitation {
  id: string;
  tenantId: string;
  email: string;
  name: string;
  role: TenantRole;
  status: InvitationStatus;
  phone?: string;
  shift?: Member["shift"];
  invitedByUserId: string;
  invitedAt: string;
  acceptedAt?: string;
  /** Secret join token (UUID) — share only via your invite link. */
  token?: string;
  expiresAt?: string;
}

export interface AuthMethod {
  id: string;
  userId: string;
  provider: AuthProvider;
  email: string;
  providerAccountId: string;
  password?: string;
  createdAt: string;
  lastUsedAt?: string;
}
