import { createContext, ReactNode, useContext, useEffect, useMemo, useState, useCallback, useRef } from "react";
import { supabase } from "@/utils/supabase";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { useSync } from "@/context/SyncContext";
import { syncManager } from "@/lib/sync-manager";
import { Branch } from "@/types/tenant";
import { toast } from "sonner";

interface BranchRow {
  id: string;
  tenant_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  is_main_branch: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface BranchContextType {
  branches: Branch[];
  currentBranch: Branch | null;
  isLoading: boolean;
  canAddBranch: boolean;
  branchLimit: number | null;
  
  switchBranch: (branchId: string) => void;
  createBranch: (input: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
  }) => Promise<Branch>;
  updateBranch: (id: string, updates: Partial<Branch>) => Promise<void>;
  deleteBranch: (id: string) => Promise<void>;
  refreshBranches: () => Promise<void>;
}

const BranchContext = createContext<BranchContextType | null>(null);

const SELECTED_BRANCH_KEY = "bar-os:selected-branch";

const mapBranch = (row: BranchRow): Branch => ({
  id: row.id,
  tenantId: row.tenant_id,
  name: row.name,
  address: row.address ?? undefined,
  phone: row.phone ?? undefined,
  email: row.email ?? undefined,
  isMainBranch: row.is_main_branch,
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const getStoredBranchId = (tenantId: string) => {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(`${SELECTED_BRANCH_KEY}:${tenantId}`);
};

const setStoredBranchId = (tenantId: string, branchId: string | null) => {
  if (typeof window === "undefined") return;
  const key = `${SELECTED_BRANCH_KEY}:${tenantId}`;
  if (!branchId) {
    window.localStorage.removeItem(key);
    return;
  }
  window.localStorage.setItem(key, branchId);
};

export function BranchProvider({ children }: { children: ReactNode }) {
  const { currentTenant, currentUser, isManager } = useTenant();
  const { subscription, currentPlan } = useSubscription();
  const { registerSync } = useSync();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranchId, setCurrentBranchId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const tenantIdRef = useRef(currentTenant?.id ?? null);
  tenantIdRef.current = currentTenant?.id ?? null;

  const currentBranch = branches.find(b => b.id === currentBranchId) ?? null;
  const branchLimit = currentPlan?.maxBranches ?? null;
  const canAddBranch = branchLimit === null || branches.length < branchLimit;

  const loadBranches = async () => {
    if (!currentTenant) {
      setBranches([]);
      setCurrentBranchId(null);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true)
        .order("is_main_branch", { ascending: false })
        .order("created_at", { ascending: true });

      if (error) {
        // Check if the error is because the branches table doesn't exist
        if (error.code === 'PGRST116' || error.message.includes('relation "public.branches" does not exist')) {
          console.warn("Branches table not found. Please run the branches migration.");
          toast.error("Branches feature not available. Please contact support.");
          setBranches([]);
          setCurrentBranchId(null);
          return;
        }
        throw error;
      }

      const branchList = (data as BranchRow[]).map(mapBranch);
      setBranches(branchList);

      // Set current branch
      const storedBranchId = getStoredBranchId(currentTenant.id);
      const validBranchId = storedBranchId && branchList.find(b => b.id === storedBranchId)?.id;
      const selectedBranchId = validBranchId || branchList.find(b => b.isMainBranch)?.id || branchList[0]?.id || null;
      
      setCurrentBranchId(selectedBranchId);
      if (selectedBranchId) {
        setStoredBranchId(currentTenant.id, selectedBranchId);
      }
    } catch (error) {
      console.error("Failed to load branches:", error);
      toast.error("Failed to load branches");
      // Set empty state on error
      setBranches([]);
      setCurrentBranchId(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, [currentTenant?.id]);

  const syncBranches = useCallback(async () => {
    const tid = tenantIdRef.current;
    if (!tid) return;
    try {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .eq("tenant_id", tid)
        .eq("is_active", true)
        .order("is_main_branch", { ascending: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      const branchList = (data as BranchRow[]).map(mapBranch);
      setBranches(branchList);
    } catch (e) {
      console.error("Sync branches failed:", e);
    }
  }, []);

  useEffect(() => {
    if (!currentTenant?.id) return;
    registerSync("branches", syncBranches);
  }, [currentTenant?.id, registerSync, syncBranches]);

  const switchBranch = (branchId: string) => {
    if (!currentTenant) return;
    
    const branch = branches.find(b => b.id === branchId);
    if (!branch) return;

    setCurrentBranchId(branchId);
    setStoredBranchId(currentTenant.id, branchId);
  };

  const createBranch = async (input: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
  }): Promise<Branch> => {
    if (!currentTenant) throw new Error("No tenant selected");
    if (!isManager) throw new Error("Insufficient permissions");
    if (!canAddBranch) throw new Error("Branch limit reached for current subscription");

    const { data, error } = await supabase.rpc("create_branch", {
      _tenant_id: currentTenant.id,
      _name: input.name.trim(),
      _address: input.address?.trim() || null,
      _phone: input.phone?.trim() || null,
      _email: input.email?.trim() || null,
    });

    if (error) throw error;
    if (!data) throw new Error("Failed to create branch");

    const newBranch = mapBranch(data as BranchRow);
    await loadBranches(); // Refresh the list
    return newBranch;
  };

  const updateBranch = async (id: string, updates: Partial<Branch>) => {
    if (!currentTenant) throw new Error("No tenant selected");
    if (!isManager) throw new Error("Insufficient permissions");

    const updateData: Record<string, any> = {};
    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.address !== undefined) updateData.address = updates.address || null;
    if (updates.phone !== undefined) updateData.phone = updates.phone || null;
    if (updates.email !== undefined) updateData.email = updates.email || null;
    if (updates.isActive !== undefined) updateData.is_active = updates.isActive;

    const { error } = await supabase
      .from("branches")
      .update(updateData)
      .eq("id", id)
      .eq("tenant_id", currentTenant.id);

    if (error) throw error;
    await loadBranches(); // Refresh the list
  };

  const deleteBranch = async (id: string) => {
    if (!currentTenant) throw new Error("No tenant selected");
    if (!isManager) throw new Error("Insufficient permissions");

    const branch = branches.find(b => b.id === id);
    if (!branch) throw new Error("Branch not found");
    if (branch.isMainBranch) throw new Error("Cannot delete main branch");

    const { error } = await supabase
      .from("branches")
      .update({ is_active: false })
      .eq("id", id)
      .eq("tenant_id", currentTenant.id);

    if (error) throw error;

    // If we're deleting the current branch, switch to main branch
    if (currentBranchId === id) {
      const mainBranch = branches.find(b => b.isMainBranch);
      if (mainBranch) {
        switchBranch(mainBranch.id);
      }
    }

    await loadBranches(); // Refresh the list
  };

  const refreshBranches = async () => {
    await loadBranches();
  };

  const value = useMemo<BranchContextType>(
    () => ({
      branches,
      currentBranch,
      isLoading,
      canAddBranch,
      branchLimit,
      switchBranch,
      createBranch,
      updateBranch,
      deleteBranch,
      refreshBranches,
    }),
    [branches, currentBranch, isLoading, canAddBranch, branchLimit]
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error("useBranch must be used within BranchProvider");
  return ctx;
}