import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Order, ServiceRequest } from "@/types/bar";
import { X, Users, Divide, Plus, Minus, Receipt } from "lucide-react";

interface SplitBillModalProps {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  formatPrice: (n: number) => string;
  partySize?: number;
  onRequestBill?: (note?: string, split?: ServiceRequest["split"]) => void;
}

type Mode = "equal" | "by-item";

interface FlatLineItem {
  /** Composite id: orderId + idx + unitIndex */
  uid: string;
  orderId: string;
  itemIdx: number;
  unitIndex: number;
  name: string;
  unitPrice: number;
}

export function SplitBillModal({
  open,
  onClose,
  orders,
  formatPrice,
  partySize,
  onRequestBill,
}: SplitBillModalProps) {
  const [mode, setMode] = useState<Mode>("equal");
  const [people, setPeople] = useState<number>(Math.max(2, partySize ?? 2));
  // by-item assignment: uid -> personIndex (0..people-1) | null
  const [assignment, setAssignment] = useState<Record<string, number | null>>({});

  const grandTotal = useMemo(
    () => orders.reduce((s, o) => s + o.total, 0),
    [orders]
  );

  /** Flatten each item into individual units so a "2× Mojito" can be split between two people. */
  const flatItems: FlatLineItem[] = useMemo(() => {
    const out: FlatLineItem[] = [];
    orders.forEach((o) => {
      o.items.forEach((it, itemIdx) => {
        for (let u = 0; u < it.quantity; u++) {
          out.push({
            uid: `${o.id}-${itemIdx}-${u}`,
            orderId: o.id,
            itemIdx,
            unitIndex: u,
            name: it.name,
            unitPrice: it.price,
          });
        }
      });
    });
    return out;
  }, [orders]);

  const perPersonByItem = useMemo(() => {
    const totals = Array.from({ length: people }, () => 0);
    let unassigned = 0;
    flatItems.forEach((f) => {
      const p = assignment[f.uid];
      if (p == null || p >= people) unassigned += f.unitPrice;
      else totals[p] += f.unitPrice;
    });
    return { totals, unassigned };
  }, [flatItems, assignment, people]);

  const equalSplit = grandTotal / Math.max(1, people);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-foreground/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-card w-full sm:max-w-lg sm:rounded-3xl rounded-t-3xl border border-border max-h-[92vh] flex flex-col animate-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border shrink-0">
          <div>
            <p className="text-base font-semibold text-foreground">Split the bill</p>
            <p className="text-xs text-muted-foreground">Total {formatPrice(grandTotal)}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="px-4 pt-3">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted">
            <button
              onClick={() => setMode("equal")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                mode === "equal" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Divide className="h-4 w-4" /> Split equally
            </button>
            <button
              onClick={() => setMode("by-item")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                mode === "by-item" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Receipt className="h-4 w-4" /> Split by item
            </button>
          </div>
        </div>

        {/* People counter */}
        <div className="px-4 pt-4 flex items-center justify-between">
          <label className="text-sm font-medium text-foreground flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" /> Number of people
          </label>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setPeople((v) => Math.max(2, v - 1))}>
              <Minus className="h-3 w-3" />
            </Button>
            <Input
              type="number"
              min={2}
              max={20}
              value={people}
              onChange={(e) => setPeople(Math.max(2, Math.min(20, Number(e.target.value) || 2)))}
              className="w-14 h-8 text-center text-sm"
            />
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setPeople((v) => Math.min(20, v + 1))}>
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {mode === "equal" ? (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5 text-center">
              <p className="text-xs uppercase tracking-wide text-primary font-medium">Each person pays</p>
              <p className="text-4xl font-bold text-foreground mt-2 tabular-nums">{formatPrice(equalSplit)}</p>
              <p className="text-xs text-muted-foreground mt-2">
                {formatPrice(grandTotal)} ÷ {people} {people === 1 ? "person" : "people"}
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Tap an item to assign it to a person.</p>
              <div className="space-y-1.5">
                {flatItems.map((f) => {
                  const p = assignment[f.uid];
                  return (
                    <div
                      key={f.uid}
                      className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-background"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{f.name}</p>
                        <p className="text-[11px] text-muted-foreground">{formatPrice(f.unitPrice)}</p>
                      </div>
                      <div className="flex gap-1 flex-wrap justify-end">
                        {Array.from({ length: people }).map((_, i) => (
                          <button
                            key={i}
                            onClick={() =>
                              setAssignment((prev) => ({
                                ...prev,
                                [f.uid]: prev[f.uid] === i ? null : i,
                              }))
                            }
                            className={`h-7 min-w-[28px] px-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                              p === i
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-card text-muted-foreground border-border hover:border-primary/40"
                            }`}
                          >
                            P{i + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Per-person totals */}
              <div className="rounded-2xl border border-border bg-muted/30 p-3 space-y-1.5">
                {perPersonByItem.totals.map((t, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Person {i + 1}</span>
                    <span className="font-semibold text-foreground tabular-nums">{formatPrice(t)}</span>
                  </div>
                ))}
                {perPersonByItem.unassigned > 0 && (
                  <div className="flex justify-between text-sm pt-1.5 border-t border-border">
                    <span className="text-warning">Unassigned</span>
                    <span className="font-semibold text-warning tabular-nums">{formatPrice(perPersonByItem.unassigned)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm pt-1.5 border-t border-border">
                  <span className="text-foreground font-medium">Total</span>
                  <span className="font-bold text-foreground tabular-nums">{formatPrice(grandTotal)}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border space-y-2 shrink-0">
          {onRequestBill && (
            <Button
              className="w-full h-11"
              onClick={() => {
                const note =
                  mode === "equal"
                    ? `Split equally between ${people}`
                    : `Split by item across ${people} people`;
                const split: ServiceRequest["split"] =
                  mode === "equal"
                    ? { mode: "equal", people }
                    : {
                        mode: "by-item",
                        people,
                        assignments: flatItems
                          .filter((f) => assignment[f.uid] != null && assignment[f.uid]! < people)
                          .map((f) => ({
                            orderId: f.orderId,
                            itemIdx: f.itemIdx,
                            unitIndex: f.unitIndex,
                            name: f.name,
                            price: f.unitPrice,
                            person: assignment[f.uid] as number,
                          })),
                      };
                onRequestBill(note, split);
                onClose();
              }}
            >
              <Receipt className="h-4 w-4 mr-2" /> Request bill ({formatPrice(grandTotal)})
            </Button>
          )}
          <Button variant="outline" className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
