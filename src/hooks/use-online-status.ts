import { useEffect, useState } from "react";

/** Returns true when the browser reports an active network connection. */
export function useOnlineStatus() {
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  useEffect(() => {
    const onUp = () => setOnline(true);
    const onDown = () => setOnline(false);
    window.addEventListener("online", onUp);
    window.addEventListener("offline", onDown);
    return () => {
      window.removeEventListener("online", onUp);
      window.removeEventListener("offline", onDown);
    };
  }, []);
  return online;
}

interface NetInfo {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
  rtt?: number;
  addEventListener?: (e: string, cb: () => void) => void;
  removeEventListener?: (e: string, cb: () => void) => void;
}

/**
 * Reports a "slow" effective connection (2g / slow-2g / save-data / very low
 * downlink). Uses the Network Information API when available — falls back to
 * `false` on browsers (Safari/Firefox) that don't expose it.
 */
export function useSlowConnection() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: NetInfo };
    const c = nav.connection;
    if (!c) return;
    const evaluate = () => {
      const eff = c.effectiveType || "";
      const isSlow =
        c.saveData === true ||
        eff === "slow-2g" ||
        eff === "2g" ||
        (typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 0.5) ||
        (typeof c.rtt === "number" && c.rtt > 1000);
      setSlow(isSlow);
    };
    evaluate();
    c.addEventListener?.("change", evaluate);
    return () => c.removeEventListener?.("change", evaluate);
  }, []);
  return slow;
}
