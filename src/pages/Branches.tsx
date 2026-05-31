import BranchManager from "@/components/branches/BranchManager";
import BranchLimitGate from "@/components/subscription/BranchLimitGate";

export default function Branches() {
  return (
    <BranchLimitGate action="access">
      <BranchManager />
    </BranchLimitGate>
  );
}