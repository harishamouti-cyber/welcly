/**
 * A small time-limited memory for public checks (the AI check and the trust grader). The same
 * site checked again within a few minutes, often right after sharing the link, answers at once
 * instead of reading the site again. Kept per server instance; nothing is written anywhere.
 */
export function recentResults<T>(ttlMs: number, max = 200) {
  const store = new Map<string, { at: number; value: Promise<T> }>();
  return {
    /** Returns the remembered result, or runs `make` once (concurrent callers share it). */
    get(key: string, make: () => Promise<T>): Promise<T> {
      const now = Date.now();
      const hit = store.get(key);
      if (hit && now - hit.at < ttlMs) return hit.value;
      const value = make();
      store.set(key, { at: now, value });
      // A failed check is not remembered, so trying again really tries again.
      value.catch(() => {
        if (store.get(key)?.value === value) store.delete(key);
      });
      while (store.size > max)
        store.delete(store.keys().next().value as string);
      return value;
    },
  };
}
