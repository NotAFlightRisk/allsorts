const entries = new Map<string, { expires: number; value: Promise<unknown> }>();
const limit = 500;

// Memoises the promise, so cards asking for the same rows share one query
export function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = entries.get(key);
  entries.delete(key);
  if (hit && hit.expires > Date.now()) {
    entries.set(key, hit);
    return hit.value as Promise<T>;
  }
  const value = load();
  entries.set(key, { expires: Date.now() + ttl, value });
  value.catch(() => entries.get(key)?.value === value && entries.delete(key));
  if (entries.size > limit) entries.delete(entries.keys().next().value!);
  return value;
}
