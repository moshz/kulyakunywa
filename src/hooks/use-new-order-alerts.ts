import { useEffect, useRef, useState, useCallback } from "react";
import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Order } from "@/types/bar";

const SEEN_KEY = "bar-os:seen-orders";

const loadSeen = (): Set<string> => {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
};
const saveSeen = (set: Set<string>) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(set)));
  } catch {
    /* noop */
  }
};

/**
 * Tracks which orders the staff has already "seen" (via TopBar bell).
 * Returns unseen orders + helpers to mark seen and detect tabs that just got an extra order.
 */
export function useNewOrderAlerts() {
  const { currentTenant } = useTenant();
  const tenantId = currentTenant?.id;
  const { orders, getTabById } = useBar();
  const { toast } = useToast();
  const [seen, setSeen] = useState<Set<string>>(() => loadSeen());
  const prevIds = useRef<Set<string>>(new Set());
  const bootstrapped = useRef(false);

  useEffect(() => {
    bootstrapped.current = false;
    prevIds.current = new Set();
  }, [tenantId]);

  /**
   * Baseline + delta in one effect: first snapshot from Supabase (possibly after async load)
   * must not toast once per row; only later INSERTs do.
   */
  useEffect(() => {
    if (orders.length === 0) {
      const t = setTimeout(() => {
        if (!bootstrapped.current) {
          bootstrapped.current = true;
          prevIds.current = new Set();
        }
      }, 2500);
      return () => clearTimeout(t);
    }

    if (!bootstrapped.current) {
      bootstrapped.current = true;
      const ids = orders.map((o) => o.id);
      prevIds.current = new Set(ids);
      setSeen((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        saveSeen(next);
        return next;
      });
      return;
    }

    if (prevIds.current.size === 0) {
      const ids = orders.map((o) => o.id);
      prevIds.current = new Set(ids);
      setSeen((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        saveSeen(next);
        return next;
      });
      return;
    }

    const currentIds = new Set(orders.map((o) => o.id));
    const fresh: Order[] = orders.filter((o) => !prevIds.current.has(o.id));
    if (fresh.length > 0) {
      fresh.forEach((o) => {
        const tab = getTabById(o.tabId);
        const tabOrders = orders.filter((x) => x.tabId === o.tabId);
        const isAddition = tabOrders.length > 1;
        const label = `T${o.tableNumber}${tab?.letter ? `·${tab.letter}` : ""}`;
        toast({
          title: isAddition ? `🔁 New items added · ${label}` : `🔔 New order · ${label}`,
          description: o.items
            .map((i) => `${i.quantity}× ${i.name}`)
            .join(", "),
        });
      });
    }
    prevIds.current = currentIds;
  }, [orders, getTabById, toast]);

  const unseen = orders.filter((o) => !seen.has(o.id));

  const markSeen = useCallback((ids?: string[]) => {
    setSeen((prev) => {
      const next = new Set(prev);
      (ids ?? orders.map((o) => o.id)).forEach((id) => next.add(id));
      saveSeen(next);
      return next;
    });
  }, [orders]);

  /** Identify tabs that have ≥2 orders and whose latest order is recent (<3 min) — "addition" highlight */
  const recentAdditionTabIds = (() => {
    const byTab = new Map<string, Order[]>();
    orders.forEach((o) => {
      const list = byTab.get(o.tabId) ?? [];
      list.push(o);
      byTab.set(o.tabId, list);
    });
    const result = new Set<string>();
    byTab.forEach((list, tabId) => {
      if (list.length < 2) return;
      const latest = list.reduce((a, b) =>
        new Date(a.createdAt) > new Date(b.createdAt) ? a : b
      );
      const ageMin = (Date.now() - new Date(latest.createdAt).getTime()) / 60000;
      if (ageMin < 3) result.add(tabId);
    });
    return result;
  })();

  return { unseen, markSeen, recentAdditionTabIds };
}
