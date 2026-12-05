/**
 * Remembers the results of a pure function of one string (a question, a shop name). Shoppers
 * ask the same few questions again and again, and the trust test asks the same 40, so working
 * them out once saves time on every answer. The oldest entry is dropped past `max`.
 * Only for functions whose result never changes and is never modified by the caller.
 */
export function memoByString<T>(fn: (text: string) => T, max = 2000) {
  const store = new Map<string, T>();
  return (text: string): T => {
    if (store.has(text)) return store.get(text) as T;
    const value = fn(text);
    store.set(text, value);
    if (store.size > max) store.delete(store.keys().next().value as string);
    return value;
  };
}
