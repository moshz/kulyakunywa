import { Beer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface CustomerResumeTabModalProps {
  seatLabel: string;
  tabLetter?: string;
  onContinue: () => void;
  onStartFresh: () => void;
  busy?: boolean;
}

export function CustomerResumeTabModal({
  seatLabel,
  tabLetter,
  onContinue,
  onStartFresh,
  busy = false,
}: CustomerResumeTabModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
      <Card className="w-full max-w-md p-6 sm:p-8 shadow-xl border-border/80">
        <div className="flex flex-col items-center text-center">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <Beer className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Welcome back 👋</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm leading-relaxed">
            You still have an open tab on{" "}
            <span className="font-semibold text-foreground">
              {seatLabel}
              {tabLetter ? ` · ${tabLetter}` : ""}
            </span>
            . Pick up where you left off or start a new tab.
          </p>

          <Button
            type="button"
            className="w-full mt-8 h-12 text-base font-semibold"
            disabled={busy}
            onClick={onContinue}
          >
            Continue my tab
          </Button>

          <button
            type="button"
            className="mt-5 text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline disabled:opacity-50"
            disabled={busy}
            onClick={onStartFresh}
          >
            Start a fresh tab instead
          </button>
        </div>
      </Card>
    </div>
  );
}
