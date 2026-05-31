import { useState } from "react";
import { Beer, Minus, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface CustomerStartTabModalProps {
  seatLabel: string;
  onStart: (partySize: number) => void;
  busy?: boolean;
}

export function CustomerStartTabModal({
  seatLabel,
  onStart,
  busy = false,
}: CustomerStartTabModalProps) {
  const [partySize, setPartySize] = useState(2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
      <Card className="w-full max-w-md p-6 sm:p-8 shadow-xl border-border/80">
        <div className="flex flex-col items-center text-center">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <Beer className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Welcome to {seatLabel}</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm leading-relaxed">
            We&apos;ll open a fresh tab just for you. Other people at this table get their own — no mixed bills.
          </p>

          <div className="w-full mt-8 text-left">
            <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
              <Users className="h-4 w-4 text-muted-foreground" />
              How many in your party?
            </label>
            <div className="flex items-center justify-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-lg"
                disabled={partySize <= 1 || busy}
                onClick={() => setPartySize((n) => Math.max(1, n - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="text-4xl font-semibold tabular-nums w-12 text-center">{partySize}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-lg"
                disabled={partySize >= 20 || busy}
                onClick={() => setPartySize((n) => Math.min(20, n + 1))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <Button
            type="button"
            className="w-full mt-8 h-12 text-base font-semibold"
            disabled={busy}
            onClick={() => onStart(partySize)}
          >
            Start my tab
          </Button>

          <p className="text-[11px] text-muted-foreground mt-4 leading-relaxed max-w-xs">
            Your tab stays on this device. Closing the browser keeps it open — staff can close it for you.
          </p>
        </div>
      </Card>
    </div>
  );
}
