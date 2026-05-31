import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRightLeft } from "lucide-react";
import type { BarTable } from "@/types/bar";

const allowAllTables: (t: BarTable) => boolean = () => true;

export interface MoveTabPickerDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called when user picks a destination table (may be async). */
  onSelectTable: (newTableId: string) => void | Promise<void>;
  tables: BarTable[];
  currentTableId: string;
  fromTableNumber: number;
  fromLetter?: string;
  /** Extra filter on destination tables (e.g. hide reserved/cleaning for customers). */
  filterTable?: (t: BarTable) => boolean;
  /** Disables grid while a move is in flight. */
  isSubmitting?: boolean;
}

/**
 * Shared “pick destination table” UI for staff (Orders) and customer self-service move-tab.
 */
export function MoveTabPickerDialog({
  open,
  onClose,
  onSelectTable,
  tables,
  currentTableId,
  fromTableNumber,
  fromLetter,
  filterTable = allowAllTables,
  isSubmitting = false,
}: MoveTabPickerDialogProps) {
  const [zone, setZone] = useState<string>("All");

  const zones = useMemo(
    () => ["All", ...Array.from(new Set(tables.map((t) => t.zone).filter(Boolean)))],
    [tables]
  );

  const candidates = useMemo(() => {
    return tables.filter(
      (t) =>
        t.id !== currentTableId &&
        filterTable(t) &&
        (zone === "All" || t.zone === zone)
    );
  }, [tables, currentTableId, zone, filterTable]);

  if (!open) return null;

  const fromLabel = fromLetter ? `${fromTableNumber}·${fromLetter}` : String(fromTableNumber);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/30 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-card border border-border shadow-xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" /> Move tab
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            From Table {fromLabel} — pick a destination. Items, orders &amp; requests stay on this tab and
            update for staff in real time.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-muted-foreground mr-1">Zone:</span>
          {zones.map((z) => (
            <button
              key={z}
              type="button"
              disabled={isSubmitting}
              onClick={() => setZone(z)}
              className={`px-2.5 py-1 text-[11px] rounded-full border ${
                zone === z
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {z}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto">
          {candidates.length === 0 ? (
            <p className="col-span-full text-center text-xs text-muted-foreground py-6">
              No other tables in this zone.
            </p>
          ) : (
            candidates.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => void onSelectTable(t.id)}
                className="p-3 rounded-lg border border-border bg-background hover:border-primary hover:bg-primary/5 text-left transition-colors disabled:opacity-50 disabled:pointer-events-none"
              >
                <p className="text-sm font-semibold text-foreground">Table {t.number}</p>
                <p className="text-[11px] text-muted-foreground">
                  {t.zone} · {t.seats} seats
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">{t.status}</p>
              </button>
            ))
          )}
        </div>

        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
