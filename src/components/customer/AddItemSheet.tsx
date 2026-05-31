import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { X, Plus, Minus, AlertTriangle } from "lucide-react";
import { Drink } from "@/types/bar";
import { useLang } from "@/lib/i18n";

interface Props {
  drink: Drink;
  formatPrice: (n: number) => string;
  onClose: () => void;
  onAdd: (qty: number, notes?: string) => void;
}

export function AddItemSheet({ drink, formatPrice, onClose, onAdd }: Props) {
  const { t } = useLang();
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");

  return (
    <div className="fixed inset-0 z-[80] bg-foreground/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="bg-card w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-border max-h-[90vh] flex flex-col animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-border flex items-start justify-between gap-3 shrink-0">
          <div className="flex gap-3 min-w-0">
            <div className="text-4xl shrink-0">{drink.image}</div>
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground truncate">{drink.name}</p>
              <p className="text-xs text-muted-foreground line-clamp-2">{drink.description}</p>
              <p className="text-sm font-semibold text-primary mt-1">{formatPrice(drink.price)}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-muted shrink-0"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {(drink.ingredients || (drink.allergens && drink.allergens.length > 0)) && (
            <div className="space-y-2 text-xs">
              {drink.ingredients && (
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold mb-0.5">{t("ingredients")}</p>
                  <p className="text-foreground">{drink.ingredients}</p>
                </div>
              )}
              {drink.allergens && drink.allergens.length > 0 && (
                <div className="flex items-start gap-1.5 p-2 rounded-lg bg-warning/10 border border-warning/30">
                  <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
                  <p className="text-warning text-[11px]">
                    <span className="font-semibold">{t("contains")}: </span>
                    {drink.allergens.join(", ")}
                  </p>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
              {t("special_request")}
            </label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("request_placeholder")}
              rows={3}
              className="mt-1.5 resize-none"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">Quantity</span>
            <div className="flex items-center gap-3 bg-muted rounded-full p-1">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-8 w-8 rounded-full bg-background flex items-center justify-center">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-base font-semibold tabular-nums min-w-[24px] text-center">{qty}</span>
              <button onClick={() => setQty((q) => q + 1)} className="h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border shrink-0">
          <Button
            className="w-full h-12 text-base"
            onClick={() => onAdd(qty, notes.trim() || undefined)}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            {t("add_to_order")} — {formatPrice(drink.price * qty)}
          </Button>
        </div>
      </div>
    </div>
  );
}
