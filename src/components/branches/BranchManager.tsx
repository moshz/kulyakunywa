import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useBranch } from "@/context/BranchContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { 
  Plus, 
  MapPin, 
  Phone, 
  Mail, 
  Edit, 
  Trash2, 
  Building2,
  Crown,
  AlertCircle,
  Zap,
  ArrowRight,
} from "lucide-react";
import { Branch } from "@/types/tenant";

export default function BranchManager() {
  const navigate = useNavigate();
  const { 
    branches, 
    currentBranch, 
    canAddBranch, 
    branchLimit, 
    createBranch, 
    updateBranch, 
    deleteBranch,
    switchBranch 
  } = useBranch();
  const { currentPlan } = useSubscription();
  
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [detailBranch, setDetailBranch] = useState<Branch | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
  });

  const resetForm = () => {
    setFormData({ name: "", address: "", phone: "", email: "" });
    setEditingBranch(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Branch name is required");
      return;
    }

    setIsSubmitting(true);
    try {
      await createBranch(formData);
      toast.success("Branch created successfully");
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create branch");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch || !formData.name.trim()) {
      toast.error("Branch name is required");
      return;
    }

    setIsSubmitting(true);
    try {
      await updateBranch(editingBranch.id, formData);
      toast.success("Branch updated successfully");
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update branch");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (branch: Branch) => {
    setFormData({
      name: branch.name,
      address: branch.address || "",
      phone: branch.phone || "",
      email: branch.email || "",
    });
    setEditingBranch(branch);
  };

  const handleDelete = async (branch: Branch) => {
    if (!confirm(`Are you sure you want to delete "${branch.name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await deleteBranch(branch.id);
      if (detailBranch?.id === branch.id) setDetailBranch(null);
      toast.success("Branch deleted successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete branch");
    }
  };

  const handleAddBranch = () => {
    if (!canAddBranch) {
      toast.error(`You've reached the limit of ${branchLimit} branches for your ${currentPlan?.name} plan`);
      return;
    }
    navigate("/onboarding");
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Branch Management</h2>
          <p className="text-[13px] text-muted-foreground">Manage your business locations and branches</p>
        </div>
        <button onClick={handleAddBranch} disabled={!canAddBranch} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0">
          <Plus className="h-3.5 w-3.5" />
          Add Branch
        </button>
      </div>

      {/* Subscription Limits Info */}
      <div className="border border-blue-200 dark:border-blue-800 rounded-lg p-4 bg-blue-50 dark:bg-blue-950">
        <div className="flex items-start gap-3">
          <Building2 className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-blue-900 dark:text-blue-100">Branch Limits - {currentPlan?.name} Plan</p>
            <p className="text-[13px] text-blue-700 dark:text-blue-200">
              {branchLimit === null ? (
                "Unlimited branches available"
              ) : (
                `${branches.length} of ${branchLimit} branches used`
              )}
              {!canAddBranch && (
                <span className="ml-2 text-amber-600">
                  <AlertCircle className="h-3.5 w-3.5 inline mr-0.5" />
                  Upgrade to add more branches
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Two-panel layout */}
      <div className="flex flex-col lg:flex-row gap-5">
        {/* Left panel: branch list */}
        <div className="w-full lg:w-72 xl:w-80 shrink-0">
          <div className="border border-border rounded-lg overflow-hidden">
            {branches.length === 0 ? (
              <div className="p-6 text-center">
                <Building2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground mb-3">No branches yet</p>
                <button onClick={handleAddBranch} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors">
                  <Plus className="h-3.5 w-3.5" />
                  Create First Branch
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {branches.map((branch) => (
                  <div
                    key={branch.id}
                    className={`p-3 cursor-pointer transition-colors ${
                      detailBranch?.id === branch.id
                        ? "bg-accent"
                        : "hover:bg-accent/50"
                    }`}
                    onClick={() => setDetailBranch(branch)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <h3 className="text-[13px] font-medium text-foreground truncate">{branch.name}</h3>
                          {branch.isMainBranch && (
                            <Crown className="h-3 w-3 text-amber-500 shrink-0" />
                          )}
                          {currentBranch?.id === branch.id && (
                            <span className="inline-flex items-center text-[10px] font-medium h-4 px-1.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 shrink-0">Active</span>
                          )}
                        </div>
                        {branch.address && (
                          <p className="text-[11px] text-muted-foreground truncate">{branch.address}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right panel: detail / form / placeholder */}
        <div className="flex-1 min-w-0">
          {editingBranch ? (
            <div className="border border-border rounded-lg">
              <div className="px-5 py-3 border-b border-border flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Edit Branch</h3>
                <button onClick={resetForm} className="text-[11px] text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
              </div>
              <form onSubmit={handleUpdate} className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">Branch Name *</label>
                  <input
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Downtown Location"
                    required
                    className="w-full h-8 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20 transition-colors"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-muted-foreground">Phone Number</label>
                    <input
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+256 700 000 000"
                      className="w-full h-8 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20 transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-muted-foreground">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="branch@business.com"
                      className="w-full h-8 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20 transition-colors"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">Address</label>
                  <input
                    value={formData.address}
                    onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="123 Main Street, Kampala"
                    className="w-full h-8 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20 transition-colors"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="submit" disabled={isSubmitting} className="inline-flex items-center justify-center text-[13px] font-medium h-8 px-3.5 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40 disabled:pointer-events-none">
                    {isSubmitting ? "Saving..." : "Update Branch"}
                  </button>
                  <button type="button" onClick={resetForm} className="inline-flex items-center justify-center text-[13px] font-medium h-8 px-3.5 rounded-md border border-border bg-background hover:bg-accent transition-colors">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          ) : detailBranch ? (
            /* Branch Detail Panel */
            <div className="border border-border rounded-lg">
              {/* Header */}
              <div className="px-5 py-4 border-b border-border">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-base font-semibold text-foreground">{detailBranch.name}</h3>
                      {detailBranch.isMainBranch && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium h-5 px-1.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 shrink-0">
                          <Crown className="h-2.5 w-2.5" />
                          Main
                        </span>
                      )}
                      {currentBranch?.id === detailBranch.id ? (
                        <span className="inline-flex items-center text-[10px] font-medium h-5 px-1.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 shrink-0">Active</span>
                      ) : (
                        <span className="inline-flex items-center text-[10px] font-medium h-5 px-1.5 rounded bg-muted text-muted-foreground shrink-0">Inactive</span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {detailBranch.isMainBranch ? "Primary business location" : "Additional branch location"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Details */}
              <div className="px-5 py-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Address</p>
                    <p className="text-[13px] text-foreground mt-0.5">{detailBranch.address || "\u2014"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Phone</p>
                    <p className="text-[13px] text-foreground mt-0.5">{detailBranch.phone || "\u2014"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Email</p>
                    <p className="text-[13px] text-foreground mt-0.5">{detailBranch.email || "\u2014"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Status</p>
                    <p className="text-[13px] text-foreground mt-0.5 capitalize">{detailBranch.isActive ? "Active" : "Inactive"}</p>
                  </div>
                </div>

                <div className="border-t border-border pt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Created</p>
                      <p className="text-[13px] text-foreground mt-0.5">{formatDate(detailBranch.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Last Updated</p>
                      <p className="text-[13px] text-foreground mt-0.5">{formatDate(detailBranch.updatedAt)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="px-5 py-3 border-t border-border flex items-center gap-2">
                <button
                  onClick={() => handleEdit(detailBranch)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-accent transition-colors"
                >
                  <Edit className="h-3.5 w-3.5" />
                  Edit
                </button>
                {detailBranch.id !== currentBranch?.id && (
                  <button
                    onClick={() => switchBranch(detailBranch.id)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-accent transition-colors"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Set as Active
                  </button>
                )}
                {!detailBranch.isMainBranch && (
                  <button
                    onClick={() => handleDelete(detailBranch)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-destructive/10 text-destructive transition-colors ml-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* No branch selected placeholder */
            <div className="border border-border rounded-lg p-10 text-center">
              <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-foreground mb-1">Select a branch</h3>
              <p className="text-[13px] text-muted-foreground max-w-xs mx-auto">
                Choose a branch from the list to view its details and manage its settings.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}