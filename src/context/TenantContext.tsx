import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { supabase } from "@/utils/supabase";
import {
  AuthProvider,
  Invitation,
  InvitationStatus,
  Member,
  MemberStatus,
  Role,
  Tenant,
  TenantRole,
  User,
} from "@/types/tenant";

const SELECTED_TENANT_KEY = "bar-os:selected-tenant";

interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_initials: string | null;
  phone: string | null;
  primary_tenant_id: string | null;
  auth_provider: AuthProvider | null;
  onboarding_status: string | null;
  email_verified_at: string | null;
  last_sign_in_at: string | null;
  created_at: string;
}

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  country_code: string;
  logo: string | null;
  business_email: string | null;
  phone: string | null;
  created_by: string | null;
  created_at: string;
}

interface MemberRow {
  id: string;
  tenant_id: string;
  user_id: string;
  email: string;
  name: string;
  role: TenantRole;
  status: MemberStatus;
  shift: Member["shift"] | null;
  phone: string | null;
  joined_at: string;
}

interface InvitationRow {
  id: string;
  tenant_id: string;
  email: string;
  invited_name: string;
  role: TenantRole;
  status: InvitationStatus;
  phone: string | null;
  shift: Member["shift"] | null;
  invited_by_user_id: string;
  invited_at: string;
  accepted_at: string | null;
  token?: string | null;
  expires_at?: string | null;
}

interface UserRoleRow {
  user_id: string;
  role: Role;
  tenant_id: string | null;
}

interface TenantState {
  isAuthLoading: boolean;
  currentUser: User | null;
  currentTenantId: string | null;
  tenants: Tenant[];
  members: Member[];
  invitations: Invitation[];
  allUsers: User[];
  superAdminUserIds: string[];
}

interface SignUpResult {
  user: User | null;
  needsEmailVerification: boolean;
}

interface SignInResult {
  user: User;
  hasTenants: boolean;
}

interface TenantContextType {
  isAuthLoading: boolean;
  currentUser: User | null;
  currentTenant: Tenant | null;
  currentMember: Member | null;
  currentRole: TenantRole | null;
  isManager: boolean;
  isSuperAdmin: boolean;
  superAdminUserIds: string[];

  allTenants: Tenant[];
  allMembers: Member[];
  allUsers: User[];
  deleteTenant: (tenantId: string) => Promise<void>;
  setSuperAdmin: (userId: string, on: boolean) => Promise<void>;

  signInWithEmail: (email: string, password: string) => Promise<SignInResult>;
  signUpWithEmail: (input: { email: string; password: string; name: string }) => Promise<SignUpResult>;
  signInWithGoogle: (redirectRelativePath?: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;

  myTenants: Tenant[];
  myInvitations: Invitation[];
  switchTenant: (tenantId: string) => void;
  createTenant: (input: { name: string; countryCode: string; logo?: string; businessEmail?: string; phone?: string }) => Promise<Tenant>;
  acceptInvitation: (invitationId: string) => Promise<Tenant>;
  declineInvitation: (invitationId: string) => Promise<void>;
  updateTenant: (id: string, patch: Partial<Tenant>) => Promise<void>;

  tenantMembers: Member[];
  tenantInvitations: Invitation[];
  inviteMember: (input: { email: string; name: string; role: TenantRole; phone?: string; shift?: Member["shift"] }) => Promise<Invitation>;
  revokeInvitation: (id: string) => Promise<void>;
  updateMember: (id: string, patch: Partial<Member>) => Promise<void>;
  removeMember: (id: string) => Promise<void>;
}

const initialState: TenantState = {
  isAuthLoading: true,
  currentUser: null,
  currentTenantId: null,
  tenants: [],
  members: [],
  invitations: [],
  allUsers: [],
  superAdminUserIds: [],
};

const TenantContext = createContext<TenantContextType | null>(null);

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";

const getStoredTenantId = (userId: string) => {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(`${SELECTED_TENANT_KEY}:${userId}`);
};

const setStoredTenantId = (userId: string, tenantId: string | null) => {
  if (typeof window === "undefined") return;
  const key = `${SELECTED_TENANT_KEY}:${userId}`;
  if (!tenantId) {
    window.localStorage.removeItem(key);
    return;
  }
  window.localStorage.setItem(key, tenantId);
};

const unique = <T,>(values: T[]) => Array.from(new Set(values));

const mapUser = (profile: ProfileRow | null, authUser: SupabaseAuthUser): User => {
  const provider = authUser.app_metadata?.provider === "google" ? "google" : "email";
  const fallbackName =
    typeof authUser.user_metadata?.full_name === "string" && authUser.user_metadata.full_name.trim()
      ? authUser.user_metadata.full_name.trim()
      : authUser.email?.split("@")[0] ?? "User";
  const fullName = profile?.full_name?.trim() || fallbackName;

  return {
    id: authUser.id,
    name: fullName,
    email: profile?.email ?? authUser.email ?? "",
    avatarInitials: profile?.avatar_initials ?? initialsOf(fullName),
    authProvider: profile?.auth_provider ?? provider,
    emailVerified: Boolean(profile?.email_verified_at ?? authUser.email_confirmed_at),
    createdAt: profile?.created_at ?? authUser.created_at,
    lastSignInAt: profile?.last_sign_in_at ?? undefined,
  };
};

const mapTenant = (row: TenantRow): Tenant => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  countryCode: row.country_code,
  logo: row.logo ?? undefined,
  businessEmail: row.business_email ?? undefined,
  phone: row.phone ?? undefined,
  createdByUserId: row.created_by ?? "",
  createdAt: row.created_at,
});

const mapMember = (row: MemberRow): Member => ({
  id: row.id,
  tenantId: row.tenant_id,
  userId: row.user_id,
  email: row.email,
  name: row.name,
  role: row.role,
  status: row.status,
  shift: row.shift ?? undefined,
  phone: row.phone ?? undefined,
  joinedAt: row.joined_at,
});

const mapInvitation = (row: InvitationRow): Invitation => ({
  id: row.id,
  tenantId: row.tenant_id,
  email: row.email,
  name: row.invited_name,
  role: row.role,
  status: row.status,
  phone: row.phone ?? undefined,
  shift: row.shift ?? undefined,
  invitedByUserId: row.invited_by_user_id,
  invitedAt: row.invited_at,
  acceptedAt: row.accepted_at ?? undefined,
  token: row.token ?? undefined,
  expiresAt: row.expires_at ?? undefined,
});

const dedupeInvitations = (rows: Invitation[]) => {
  const seen = new Map<string, Invitation>();
  for (const invitation of rows) {
    seen.set(invitation.id, invitation);
  }
  return Array.from(seen.values());
};

const ensureArray = <T,>(value: T[] | null | undefined) => value ?? [];

async function getRequiredAuthUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("You need to sign in first");
  return data.user;
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TenantState>(initialState);

  const loadTenantState = async (
    authUser: SupabaseAuthUser | null,
    preferredTenantId?: string | null,
    retryCount = 0
  ): Promise<TenantState> => {
    if (!authUser || !authUser.email) {
      return { ...initialState, isAuthLoading: false };
    }

    const normalizedEmail = normalizeEmail(authUser.email);

    // For Google OAuth users, wait a bit for the profile to be created by the trigger
    if (retryCount === 0 && authUser.app_metadata?.provider === 'google') {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const [profileResult, myRolesResult, myMembershipsResult, ownInvitationsResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle<ProfileRow>(),
      supabase.from("user_roles").select("user_id, role, tenant_id").eq("user_id", authUser.id),
      supabase.from("members").select("*").eq("user_id", authUser.id).eq("status", "active"),
      supabase.from("tenant_invitations").select("*").eq("email", normalizedEmail).eq("status", "pending"),
    ]);

    if (profileResult.error) throw profileResult.error;
    if (myRolesResult.error) throw myRolesResult.error;
    if (myMembershipsResult.error) throw myMembershipsResult.error;
    if (ownInvitationsResult.error) throw ownInvitationsResult.error;

    // If profile doesn't exist and this is a Google user, retry a few times
    if (!profileResult.data && authUser.app_metadata?.provider === 'google' && retryCount < 3) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      return loadTenantState(authUser, preferredTenantId, retryCount + 1);
    }

    // If profile still doesn't exist after retries, create it manually
    if (!profileResult.data && authUser.app_metadata?.provider === 'google') {
      const fallbackName = authUser.user_metadata?.full_name || 
                           authUser.user_metadata?.name || 
                           authUser.email?.split('@')[0] || 'User';
      
      const { error: insertError } = await supabase.from('profiles').insert({
        id: authUser.id,
        email: authUser.email?.toLowerCase(),
        full_name: fallbackName,
        avatar_initials: fallbackName.substring(0, 2).toUpperCase(),
        auth_provider: 'google',
        onboarding_status: 'workspace_required',
        email_verified_at: new Date().toISOString(),
        last_sign_in_at: new Date().toISOString(),
      });

      if (!insertError) {
        // Retry loading the profile after manual creation
        const { data: newProfileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", authUser.id)
          .maybeSingle<ProfileRow>();
        
        if (newProfileData) {
          profileResult.data = newProfileData;
        }
      }
    }

    const currentUser = mapUser(profileResult.data ?? null, authUser);
    const myRoles = ensureArray(myRolesResult.data as UserRoleRow[] | null);
    const isSuperAdmin = myRoles.some((role) => role.role === "super_admin");

    const ownInvitations = ensureArray(ownInvitationsResult.data as InvitationRow[] | null).map(mapInvitation);
    const membershipRows = ensureArray(myMembershipsResult.data as MemberRow[] | null);

    const membershipTenantIds = unique(membershipRows.map((member) => member.tenant_id));
    const invitationTenantIds = unique(ownInvitations.map((invitation) => invitation.tenantId));
    const visibleTenantIds = unique([...membershipTenantIds, ...invitationTenantIds]);

    let tenantRows: TenantRow[] = [];
    let memberRows: MemberRow[] = [];
    let invitationRows: InvitationRow[] = [];
    let allUserRows: ProfileRow[] = [];
    let superAdminUserIds: string[] = myRoles.filter((role) => role.role === "super_admin").map((role) => role.user_id);

    if (isSuperAdmin) {
      const [tenantsResult, membersResult, invitationsResult, profilesResult, superAdminsResult] = await Promise.all([
        supabase.from("tenants").select("*").order("created_at", { ascending: false }),
        supabase.from("members").select("*"),
        supabase.from("tenant_invitations").select("*"),
        supabase.from("profiles").select("*"),
        supabase.from("user_roles").select("user_id, role, tenant_id").eq("role", "super_admin"),
      ]);

      if (tenantsResult.error) throw tenantsResult.error;
      if (membersResult.error) throw membersResult.error;
      if (invitationsResult.error) throw invitationsResult.error;
      if (profilesResult.error) throw profilesResult.error;
      if (superAdminsResult.error) throw superAdminsResult.error;

      tenantRows = ensureArray(tenantsResult.data as TenantRow[] | null);
      memberRows = ensureArray(membersResult.data as MemberRow[] | null);
      invitationRows = ensureArray(invitationsResult.data as InvitationRow[] | null);
      allUserRows = ensureArray(profilesResult.data as ProfileRow[] | null);
      superAdminUserIds = unique(
        ensureArray(superAdminsResult.data as UserRoleRow[] | null).map((role) => role.user_id)
      );
    } else {
      if (visibleTenantIds.length > 0) {
        const { data, error } = await supabase.from("tenants").select("*").in("id", visibleTenantIds);
        if (error) throw error;
        tenantRows = ensureArray(data as TenantRow[] | null);
      }

      if (membershipTenantIds.length > 0) {
        const [membersResult, visibleInvitationsResult] = await Promise.all([
          supabase.from("members").select("*").in("tenant_id", membershipTenantIds),
          supabase.from("tenant_invitations").select("*").in("tenant_id", membershipTenantIds),
        ]);

        if (membersResult.error) throw membersResult.error;
        if (visibleInvitationsResult.error) throw visibleInvitationsResult.error;

        memberRows = ensureArray(membersResult.data as MemberRow[] | null);
        invitationRows = ensureArray(visibleInvitationsResult.data as InvitationRow[] | null);
      }

      allUserRows = profileResult.data ? [profileResult.data] : [];
    }

    const tenants = tenantRows.map(mapTenant);
    const members = memberRows.map(mapMember);
    const invitations = dedupeInvitations([
      ...invitationRows.map(mapInvitation),
      ...ownInvitations,
    ]);

    const candidateTenantIds = membershipTenantIds;
    const selectedTenantId =
      (preferredTenantId && candidateTenantIds.includes(preferredTenantId) && preferredTenantId) ||
      (getStoredTenantId(authUser.id) &&
        candidateTenantIds.includes(getStoredTenantId(authUser.id) as string) &&
        (getStoredTenantId(authUser.id) as string)) ||
      (profileResult.data?.primary_tenant_id &&
        candidateTenantIds.includes(profileResult.data.primary_tenant_id) &&
        profileResult.data.primary_tenant_id) ||
      candidateTenantIds[0] ||
      null;

    setStoredTenantId(authUser.id, selectedTenantId);

    const allUsers = allUserRows.map((profile) =>
      profile.id === authUser.id
        ? currentUser
        : {
            id: profile.id,
            name: profile.full_name?.trim() || profile.email.split("@")[0],
            email: profile.email,
            avatarInitials: profile.avatar_initials ?? initialsOf(profile.full_name?.trim() || profile.email),
            authProvider: profile.auth_provider ?? "email",
            emailVerified: Boolean(profile.email_verified_at),
            createdAt: profile.created_at,
            lastSignInAt: profile.last_sign_in_at ?? undefined,
          }
    );

    return {
      isAuthLoading: false,
      currentUser,
      currentTenantId: selectedTenantId,
      tenants,
      members,
      invitations,
      allUsers,
      superAdminUserIds,
    };
  };

  const refreshFromSession = async (preferredTenantId?: string | null) => {
    setState((current) => ({ ...current, isAuthLoading: true }));
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    const nextState = await loadTenantState(data.session?.user ?? null, preferredTenantId, 0);
    setState(nextState);
    return nextState;
  };

  useEffect(() => {
    let mounted = true;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const bootstrap = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        const nextState = await loadTenantState(data.session?.user ?? null, undefined, 0);
        if (mounted) setState(nextState);
      } catch (error) {
        console.error("Failed to initialize tenant state", error);
        if (mounted) setState({ ...initialState, isAuthLoading: false });
      }
    };

    bootstrap().catch(console.error);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        try {
          if (!mounted) return;
          const nextState = await loadTenantState(session?.user ?? null, undefined, 0);
          if (mounted) setState(nextState);
        } catch (error) {
          console.error("Failed to refresh tenant state", error);
          if (mounted) setState({ ...initialState, isAuthLoading: false });
        }
      }, 300);
    });

    return () => {
      mounted = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email),
      password,
    });

    if (error) throw error;

    const nextState = await loadTenantState(data.user, undefined, 0);
    setState(nextState);
    return {
      user: nextState.currentUser!,
      hasTenants: nextState.currentTenantId !== null,
    };
  };

  const signUpWithEmail = async ({
    email,
    password,
    name,
  }: {
    email: string;
    password: string;
    name: string;
  }): Promise<SignUpResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: normalizeEmail(email),
      password,
      options: {
        data: {
          full_name: name.trim(),
        },
      },
    });

    if (error) {
      const msg = (error.message ?? "").toLowerCase();
      if (
        msg.includes("already registered") ||
        msg.includes("user already") ||
        msg.includes("already been registered") ||
        (error as { code?: string }).code === "user_already_exists"
      ) {
        throw new Error("An account with this email already exists. Sign in instead.");
      }
      throw error;
    }

    if (!data.user || !data.session) {
      return {
        user: null,
        needsEmailVerification: true,
      };
    }

    const nextState = await loadTenantState(data.user, undefined, 0);
    setState(nextState);

    return {
      user: nextState.currentUser,
      needsEmailVerification: false,
    };
  };

  const signInWithGoogle = async (redirectRelativePath = "/app") => {
    const appUrl = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/$/, "");
    const path = redirectRelativePath.startsWith("/") ? redirectRelativePath : `/${redirectRelativePath}`;
    const redirectTo = `${appUrl}${path}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error) throw error;
  };

  const signOut = async () => {
    if (state.currentUser) setStoredTenantId(state.currentUser.id, null);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setState({ ...initialState, isAuthLoading: false });
  };

  const resetPassword = async (email: string) => {
    // Professional environment-based URL handling
    const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
    const redirectTo = `${appUrl}/reset-password`;
    
    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
  };

  const switchTenant = (tenantId: string) => {
    setState((current) => ({ ...current, currentTenantId: tenantId }));
    if (state.currentUser) setStoredTenantId(state.currentUser.id, tenantId);
  };

  const createTenant = async ({
    name,
    countryCode,
    logo,
    businessEmail,
    phone,
  }: {
    name: string;
    countryCode: string;
    logo?: string;
    businessEmail?: string;
    phone?: string;
  }) => {
    const authUser = await getRequiredAuthUser();
    const { data, error } = await supabase.rpc("create_tenant_with_admin", {
      _name: name.trim(),
      _country_code: countryCode,
      _logo: logo ?? null,
      _business_email: businessEmail?.trim() || null,
      _phone: phone?.trim() || null,
    });

    if (error) throw error;

    const tenantRow = Array.isArray(data) ? data[0] : data;
    if (!tenantRow) throw new Error("The business was created but no workspace was returned");

    const nextState = await loadTenantState(authUser, tenantRow.id, 0);
    setState(nextState);
    return mapTenant(tenantRow as TenantRow);
  };

  const acceptInvitation = async (invitationId: string) => {
    const authUser = await getRequiredAuthUser();
    const { data, error } = await supabase.rpc("accept_tenant_invitation", {
      _invitation_id: invitationId,
    });

    if (error) throw error;

    const memberRow = Array.isArray(data) ? data[0] : data;
    if (!memberRow) throw new Error("Invitation accepted but no membership was returned");

    const nextState = await loadTenantState(authUser, memberRow.tenant_id, 0);
    setState(nextState);

    const tenant = nextState.tenants.find((item) => item.id === memberRow.tenant_id);
    if (!tenant) throw new Error("Joined workspace could not be loaded");
    return tenant;
  };

  const declineInvitation = async (invitationId: string) => {
    const { error } = await supabase
      .from("tenant_invitations")
      .update({ status: "declined" })
      .eq("id", invitationId);

    if (error) throw error;

    await refreshFromSession(state.currentTenantId);
  };

  const updateTenant = async (id: string, patch: Partial<Tenant>) => {
    const updates: Record<string, string | null> = {};
    if (patch.name !== undefined) updates.name = patch.name;
    if (patch.slug !== undefined) updates.slug = patch.slug;
    if (patch.countryCode !== undefined) updates.country_code = patch.countryCode;
    if (patch.logo !== undefined) updates.logo = patch.logo ?? null;
    if (patch.businessEmail !== undefined) updates.business_email = patch.businessEmail ?? null;
    if (patch.phone !== undefined) updates.phone = patch.phone ?? null;

    const { error } = await supabase.from("tenants").update(updates).eq("id", id);
    if (error) throw error;

    await refreshFromSession(state.currentTenantId);
  };

  const inviteMember = async (input: {
    email: string;
    name: string;
    role: TenantRole;
    phone?: string;
    shift?: Member["shift"];
  }) => {
    const authUser = await getRequiredAuthUser();
    const tenantId = state.currentTenantId;
    if (!tenantId) throw new Error("No workspace selected");

    const { data, error } = await supabase
      .from("tenant_invitations")
      .insert({
        tenant_id: tenantId,
        email: normalizeEmail(input.email),
        invited_name: input.name.trim(),
        role: input.role,
        invited_by_user_id: authUser.id,
        phone: input.phone?.trim() || null,
        shift: input.shift ?? null,
      })
      .select("*")
      .single();

    if (error) throw error;

    await refreshFromSession(tenantId);
    return mapInvitation(data as InvitationRow);
  };

  const revokeInvitation = async (id: string) => {
    const { error } = await supabase
      .from("tenant_invitations")
      .update({ status: "revoked" })
      .eq("id", id);

    if (error) throw error;

    await refreshFromSession(state.currentTenantId);
  };

  const updateMember = async (id: string, patch: Partial<Member>) => {
    const updates: Record<string, string | null> = {};
    if (patch.name !== undefined) updates.name = patch.name;
    if (patch.role !== undefined) updates.role = patch.role;
    if (patch.status !== undefined) updates.status = patch.status;
    if ("shift" in patch) updates.shift = patch.shift ?? null;
    if (patch.phone !== undefined) updates.phone = patch.phone ?? null;

    const { error } = await supabase.from("members").update(updates).eq("id", id);
    if (error) throw error;

    await refreshFromSession(state.currentTenantId);
  };

  const removeMember = async (id: string) => {
    const { error } = await supabase.from("members").delete().eq("id", id);
    if (error) throw error;

    await refreshFromSession(state.currentTenantId);
  };

  const deleteTenant = async (tenantId: string) => {
    const { error } = await supabase.from("tenants").delete().eq("id", tenantId);
    if (error) throw error;

    await refreshFromSession(state.currentTenantId === tenantId ? null : state.currentTenantId);
  };

  const setSuperAdmin = async (userId: string, on: boolean) => {
    if (on) {
      const { error } = await supabase.from("user_roles").insert({
        user_id: userId,
        tenant_id: null,
        role: "super_admin",
      });
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .eq("role", "super_admin")
        .is("tenant_id", null);
      if (error) throw error;
    }

    await refreshFromSession(state.currentTenantId);
  };

  const currentTenant = state.tenants.find((tenant) => tenant.id === state.currentTenantId) ?? null;
  const currentMember =
    state.currentUser && state.currentTenantId
      ? state.members.find(
          (member) =>
            member.tenantId === state.currentTenantId &&
            member.userId === state.currentUser?.id &&
            member.status === "active"
        ) ?? null
      : null;

  const currentRole = currentMember?.role ?? null;
  const isManager = currentRole === "admin" || currentRole === "manager";
  const isSuperAdmin = !!state.currentUser && state.superAdminUserIds.includes(state.currentUser.id);

  const myTenants = state.currentUser
    ? state.tenants.filter((tenant) =>
        state.members.some(
          (member) =>
            member.tenantId === tenant.id &&
            member.userId === state.currentUser?.id &&
            member.status === "active"
        )
      )
    : [];

  const myInvitations = state.currentUser
    ? state.invitations.filter(
        (invitation) =>
          invitation.status === "pending" &&
          normalizeEmail(invitation.email) === normalizeEmail(state.currentUser?.email ?? "")
      )
    : [];

  const tenantMembers = state.currentTenantId
    ? state.members.filter((member) => member.tenantId === state.currentTenantId)
    : [];

  const tenantInvitations = state.currentTenantId
    ? state.invitations.filter(
        (invitation) =>
          invitation.tenantId === state.currentTenantId && invitation.status === "pending"
      )
    : [];

  const value = useMemo<TenantContextType>(
    () => ({
      isAuthLoading: state.isAuthLoading,
      currentUser: state.currentUser,
      currentTenant,
      currentMember,
      currentRole,
      isManager,
      isSuperAdmin,
      superAdminUserIds: state.superAdminUserIds,
      allTenants: state.tenants,
      allMembers: state.members,
      allUsers: state.allUsers,
      deleteTenant,
      setSuperAdmin,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      resetPassword,
      updatePassword,
      myTenants,
      myInvitations,
      switchTenant,
      createTenant,
      acceptInvitation,
      declineInvitation,
      updateTenant,
      tenantMembers,
      tenantInvitations,
      inviteMember,
      revokeInvitation,
      updateMember,
      removeMember,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, currentTenant, currentMember, currentRole, isManager, isSuperAdmin, myTenants, myInvitations, tenantMembers, tenantInvitations]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error("useTenant must be used within TenantProvider");
  return ctx;
}
