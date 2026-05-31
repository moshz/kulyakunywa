import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

export interface DeferredOptions {
  /** Show a "still working" toast after this many ms (default 1500). */
  slowAfter?: number;
  /** Reject with a timeout error after this many ms (default 8000). */
  timeoutAfter?: number;
  /** Keep the pending state visible for at least this long so skeletons don't flash (default 250). */
  minVisibleMs?: number;
  /** Toast text on slow. */
  slowMessage?: string;
  /** Toast text on timeout. */
  timeoutMessage?: string;
}

/**
 * Wraps any (sync or async) action so the UI stays responsive on very slow
 * networks: tracks `pending` for skeleton loaders, surfaces a toast if the
 * action takes longer than `slowAfter`, and aborts with a clear error after
 * `timeoutAfter`. Prevents double-submits.
 */
export function useDeferredAction<TArgs extends unknown[], TRes>(
  action: (...args: TArgs) => TRes | Promise<TRes>,
  opts: DeferredOptions = {}
) {
  const {
    slowAfter = 1500,
    timeoutAfter = 8000,
    minVisibleMs = 250,
    slowMessage = "Still working… your network looks slow.",
    timeoutMessage = "That took too long — please try again.",
  } = opts;

  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);

  const run = useCallback(
    async (...args: TArgs): Promise<TRes | undefined> => {
      if (inFlight.current) return;
      inFlight.current = true;
      setPending(true);
      const start = Date.now();
      const slowId = window.setTimeout(() => toast.message(slowMessage), slowAfter);

      let timedOut = false;
      const timeoutPromise = new Promise<never>((_, reject) => {
        window.setTimeout(() => {
          timedOut = true;
          reject(new Error("timeout"));
        }, timeoutAfter);
      });

      try {
        const res = (await Promise.race([
          Promise.resolve().then(() => action(...args)),
          timeoutPromise,
        ])) as TRes;
        return res;
      } catch (err) {
        if (timedOut) toast.error(timeoutMessage);
        else toast.error((err as Error)?.message || "Something went wrong");
        return undefined;
      } finally {
        window.clearTimeout(slowId);
        const elapsed = Date.now() - start;
        const wait = Math.max(0, minVisibleMs - elapsed);
        window.setTimeout(() => {
          inFlight.current = false;
          setPending(false);
        }, wait);
      }
    },
    [action, slowAfter, timeoutAfter, minVisibleMs, slowMessage, timeoutMessage]
  );

  return { run, pending };
}
