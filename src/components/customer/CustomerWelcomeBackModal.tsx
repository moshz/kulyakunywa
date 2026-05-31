import { MapPin, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface CustomerWelcomeBackModalProps {
  previousSeatLabel: string;
  currentSeatLabel: string;
  onMoveToCurrentSeat: () => void;
  onReturnToPreviousSeat: () => void;
  onStartFreshHere: () => void;
  busy?: boolean;
}

export function CustomerWelcomeBackModal({
  previousSeatLabel,
  currentSeatLabel,
  onMoveToCurrentSeat,
  onReturnToPreviousSeat,
  onStartFreshHere,
  busy = false,
}: CustomerWelcomeBackModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
      <Card className="w-full max-w-md p-6 sm:p-8 shadow-xl border-border/80">
        <div className="flex flex-col items-center text-center">
          <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <MapPin className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Welcome back 👋</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm leading-relaxed">
            You already have an open tab on{" "}
            <span className="font-semibold text-foreground">{previousSeatLabel}</span>.
            Did you change seats?
          </p>

          <Button
            type="button"
            className="w-full mt-8 h-12 text-base font-semibold gap-2"
            disabled={busy}
            onClick={onMoveToCurrentSeat}
          >
            <ArrowLeftRight className="h-4 w-4" />
            Yes — move my tab to {currentSeatLabel}
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full mt-3 h-11"
            disabled={busy}
            onClick={onReturnToPreviousSeat}
          >
            Take me back to {previousSeatLabel}
          </Button>

          <button
            type="button"
            className="mt-5 text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline disabled:opacity-50"
            disabled={busy}
            onClick={onStartFreshHere}
          >
            Start a fresh tab here
          </button>
        </div>
      </Card>
    </div>
  );
}
