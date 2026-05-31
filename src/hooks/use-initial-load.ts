import { useEffect, useState } from "react";

/**
 * Returns `true` for the first `delay` ms after mount, then `false`. Used to
 * show skeleton loaders on initial render so the UI never appears blank on
 * cold loads / slow devices.
 */
export function useInitialLoad(delay = 350) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setLoading(false), delay);
    return () => window.clearTimeout(id);
  }, [delay]);
  return loading;
}
