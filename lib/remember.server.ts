import "server-only";

/**
 * Keeps an answer in this server's memory for a few seconds. Only finished answers: a Worker may not wait for something that
 * another visitor's request has started. For things that are the same for everyone, or with the player's id in the key.
 */
const kept = new Map<string, { until: number; value: unknown }>();
const MOST = 2000;

export async function remember<T>(key: string, seconds: number, load: () => Promise<T>, worthIt: (value: T) => boolean = () => true): Promise<T> {
  const have = kept.get(key);
  if (have && have.until > Date.now()) return have.value as T;
  const value = await load();
  if (worthIt(value)) {
    kept.delete(key);
    kept.set(key, { until: Date.now() + seconds * 1000, value });
    if (kept.size > MOST) kept.delete(kept.keys().next().value!);
  } else kept.delete(key);
  return value;
}

export const forget = (key: string) => void kept.delete(key);
