import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False while the server's HTML is taken over, true right after. For a page whose first picture depends on something
 * only the browser knows (its own URL, the browser's storage): drawing that part only when this is true keeps the
 * server's and the browser's first picture the same (no hydration error).
 */
export function useInBrowser(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
