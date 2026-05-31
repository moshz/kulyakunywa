import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRightLeft } from "lucide-react";
import type { HotelRoom } from "@/types/bar";

export interface MoveRoomPickerDialogProps {
  open: boolean;
  onClose: () => void;
  onSelectRoom: (newRoomId: string) => void | Promise<void>;
  rooms: HotelRoom[];
  currentRoomId: string;
  fromRoomLabel: string;
  fromLetter?: string;
  isSubmitting?: boolean;
}

export function MoveRoomPickerDialog({
  open,
  onClose,
  onSelectRoom,
  rooms,
  currentRoomId,
  fromRoomLabel,
  fromLetter,
  isSubmitting = false,
}: MoveRoomPickerDialogProps) {
  const [floor, setFloor] = useState<string>("All");

  const floors = useMemo(
    () => ["All", ...Array.from(new Set(rooms.map((r) => String(r.floor)).filter(Boolean)))],
    [rooms]
  );

  const candidates = useMemo(() => {
    return rooms.filter(
      (r) =>
        r.id !== currentRoomId &&
        r.status !== "maintenance" &&
        r.status !== "out_of_order" &&
        r.status !== "cleaning" &&
        (floor === "All" || String(r.floor) === floor)
    );
  }, [rooms, currentRoomId, floor]);

  if (!open) return null;

  const fromLabel = fromLetter ? `${fromRoomLabel}·${fromLetter}` : fromRoomLabel;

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
            From {fromLabel} — pick a destination. Items, orders &amp; requests stay on this tab and
            update for staff in real time.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-muted-foreground mr-1">Floor:</span>
          {floors.map((f) => (
            <button
              key={f}
              type="button"
              disabled={isSubmitting}
              onClick={() => setFloor(f)}
              className={`px-2.5 py-1 text-[11px] rounded-full border ${
                floor === f
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f === "All" ? "All" : `Floor ${f}`}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto">
          {candidates.length === 0 ? (
            <p className="col-span-full text-center text-xs text-muted-foreground py-6">
              No other rooms available on this floor.
            </p>
          ) : (
            candidates.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => void onSelectRoom(r.id)}
                className="p-3 rounded-lg border border-border bg-background hover:border-primary hover:bg-primary/5 text-left transition-colors disabled:opacity-50 disabled:pointer-events-none"
              >
                <p className="text-sm font-semibold text-foreground">Room {r.number}</p>
                <p className="text-[11px] text-muted-foreground">
                  Floor {r.floor} · {r.capacity} guests
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">{r.type}</p>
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
