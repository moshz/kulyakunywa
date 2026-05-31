import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";
import { formatPhoneInput, validateUgandaPhone } from "@/lib/loyalty-phone";

interface LoyaltyPhonePromptProps {
  open: boolean;
  defaultValue?: string;
  onSave: (phone: string) => void;
  onSkip: () => void;
}

export function LoyaltyPhonePrompt({ open, defaultValue = "", onSave, onSkip }: LoyaltyPhonePromptProps) {
  const [phone, setPhone] = useState(defaultValue);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    setPhone(defaultValue);
    setError("");
  }, [defaultValue, open]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const formatted = formatPhoneInput(value);
    setPhone(formatted);
    
    // Clear error when user starts typing
    if (error) {
      setError("");
    }
  };

  const handleSave = () => {
    const validation = validateUgandaPhone(phone);
    if (!validation.valid) {
      setError(validation.error || "Invalid phone number");
      return;
    }
    onSave(phone);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <Card className="w-full max-w-md p-5 space-y-4 shadow-2xl border-border/80">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Loyalty</p>
          <h3 className="text-lg font-semibold text-foreground">Add your phone number to earn points</h3>
          <p className="text-sm text-muted-foreground">
            This keeps your loyalty rewards tied to this venue only, so your points stay accurate and easy to track.
          </p>
        </div>

        <div className="space-y-2">
          <Input
            type="tel"
            value={phone}
            onChange={handlePhoneChange}
            placeholder="e.g. 0700 000 000 or +256 700 000 000"
            autoFocus
            className={error ? "border-destructive" : ""}
          />
          {error && (
            <p className="text-xs text-destructive">{error}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Uganda phone numbers only (e.g., 0700 000 000, +256 700 000 000)
          </p>
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          <Button variant="ghost" onClick={onSkip}>Skip for now</Button>
          <Button onClick={handleSave} disabled={!phone.trim() || !!error}>Save number</Button>
        </div>
      </Card>
    </div>
  );
}
