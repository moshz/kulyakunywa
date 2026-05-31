import { useState } from "react";
import { useBranch } from "@/context/BranchContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Building2, 
  ChevronDown, 
  Crown, 
  MapPin, 
  Check,
  Plus,
  Settings
} from "lucide-react";

interface BranchSwitcherProps {
  onManageBranches?: () => void;
  showManageOption?: boolean;
}

export default function BranchSwitcher({ 
  onManageBranches, 
  showManageOption = true 
}: BranchSwitcherProps) {
  const { branches, currentBranch, switchBranch, canAddBranch } = useBranch();
  const [isOpen, setIsOpen] = useState(false);

  if (branches.length === 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50">
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">No branches</span>
      </div>
    );
  }

  if (branches.length === 1) {
    const branch = branches[0];
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50">
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-foreground">{branch.name}</span>
          {branch.isMainBranch && (
            <Crown className="h-3 w-3 text-amber-500" />
          )}
        </div>
      </div>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2 justify-between min-w-[200px]">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <span className="truncate">
              {currentBranch?.name || "Select Branch"}
            </span>
            {currentBranch?.isMainBranch && (
              <Crown className="h-3 w-3 text-amber-500" />
            )}
          </div>
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="start" className="w-[250px]">
        <DropdownMenuLabel className="flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          Switch Branch
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        {branches.map((branch) => (
          <DropdownMenuItem
            key={branch.id}
            onClick={() => {
              switchBranch(branch.id);
              setIsOpen(false);
            }}
            className="flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{branch.name}</span>
                  {branch.isMainBranch && (
                    <Badge variant="secondary" className="text-xs gap-1">
                      <Crown className="h-2.5 w-2.5" />
                      Main
                    </Badge>
                  )}
                </div>
                {branch.address && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    <span className="truncate">{branch.address}</span>
                  </div>
                )}
              </div>
            </div>
            {currentBranch?.id === branch.id && (
              <Check className="h-4 w-4 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
        
        {showManageOption && (
          <>
            <DropdownMenuSeparator />
            {canAddBranch && (
              <DropdownMenuItem
                onClick={() => {
                  onManageBranches?.();
                  setIsOpen(false);
                }}
                className="cursor-pointer text-primary"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add New Branch
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() => {
                onManageBranches?.();
                setIsOpen(false);
              }}
              className="cursor-pointer"
            >
              <Settings className="h-4 w-4 mr-2" />
              Manage Branches
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}