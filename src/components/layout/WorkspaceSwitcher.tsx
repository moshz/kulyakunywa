import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";
import { ROLE_LABEL } from "@/types/tenant";
import { Building2, ChevronDown, LogOut, Plus, Check, User } from "lucide-react";

export function WorkspaceSwitcher() {
  const { currentUser, currentTenant, currentRole, myTenants, switchTenant, signOut } = useTenant();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!currentUser || !currentTenant) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted/60 transition-colors"
      >
        <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center text-base">
          {currentTenant.logo || "🍸"}
        </div>
        <div className="text-left hidden sm:block min-w-0">
          <p className="text-sm font-medium text-foreground leading-tight truncate max-w-[140px]">
            {currentTenant.name}
          </p>
          <p className="text-[10px] text-muted-foreground leading-tight capitalize">
            {currentRole ? ROLE_LABEL[currentRole] : "Member"}
          </p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-72 rounded-lg border border-border bg-card shadow-lg z-50 overflow-hidden">
          <div className="p-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
                {currentUser.avatarInitials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{currentUser.name}</p>
                <p className="text-xs text-muted-foreground truncate">{currentUser.email}</p>
              </div>
            </div>
          </div>

          <div className="px-3 pt-2 pb-1">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Your bars
            </p>
          </div>
          <div className="max-h-64 overflow-y-auto pb-1">
            {myTenants.map((t) => (
              <button
                key={t.id}
                onClick={() => { switchTenant(t.id); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/60 transition-colors text-left"
              >
                <div className="h-7 w-7 rounded-md bg-muted flex items-center justify-center text-base">
                  {t.logo || "🍸"}
                </div>
                <span className="flex-1 truncate text-card-foreground">{t.name}</span>
                {t.id === currentTenant.id && <Check className="h-3.5 w-3.5 text-primary" />}
              </button>
            ))}
            <button
              onClick={() => { setOpen(false); navigate("/onboarding"); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/60 transition-colors text-left text-muted-foreground"
            >
              <div className="h-7 w-7 rounded-md border border-dashed border-border flex items-center justify-center">
                <Plus className="h-3.5 w-3.5" />
              </div>
              <span>Create or switch bar</span>
            </button>
          </div>

          <div className="border-t border-border">
            <button
              onClick={() => { setOpen(false); navigate("/settings"); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/60 transition-colors text-muted-foreground"
            >
              <Building2 className="h-4 w-4" /> Workspace settings
            </button>
            <button
              onClick={async () => { await signOut(); setOpen(false); navigate("/login"); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/60 transition-colors text-muted-foreground"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
