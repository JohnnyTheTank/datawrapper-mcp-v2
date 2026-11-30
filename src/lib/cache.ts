import { abortable } from "./abort.js";

interface Inflight<V> {
  promise: Promise<V>;
  controller: AbortController;
  /** Callers still waiting that can give up; `Infinity` once one waits without a signal. */
  waiters: number;
}

/** Tiny TTL cache with LRU eviction and in-flight de-duplication. */
export class TtlCache<V> {
  private readonly store = new Map<string, { value: V; expires: number }>();
  private readonly inflight = new Map<string, Inflight<V>>();
  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 200,
  ) {}

  get(key: string): V | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // Map keeps insertion order: re-inserting marks the entry as most recently used.
    this.store.delete(key);
    this.store.set(key, hit);
    return hit.value;
  }

  set(key: string, value: V): void {
    if (!this.store.delete(key) && this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  /**
   * Cached value, or the result of one shared `load` for all concurrent callers. Each caller's
   * `signal` only cancels its own wait; the `signal` passed to `load` aborts once every waiting
   * caller has given up (never while a caller without a signal waits).
   */
  async getOrSet(key: string, load: (signal: AbortSignal) => Promise<V>, signal?: AbortSignal): Promise<V> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    signal?.throwIfAborted();
    let entry = this.inflight.get(key);
    if (!entry) {
      const controller = new AbortController();
      const promise = Promise.resolve()
        .then(() => load(controller.signal))
        .then((v) => {
          if (!controller.signal.aborted) this.set(key, v);
          return v;
        })
        .finally(() => {
          if (this.inflight.get(key)?.promise === promise) this.inflight.delete(key);
        });
      entry = { promise, controller, waiters: 0 };
      this.inflight.set(key, entry);
    }
    const e = entry;
    if (!signal) {
      e.waiters = Number.POSITIVE_INFINITY;
      return e.promise;
    }
    e.waiters++;
    const onAbort = () => {
      if (--e.waiters > 0) return;
      // Nobody waits any more: stop the load and let the next caller start a fresh one.
      if (this.inflight.get(key) === e) this.inflight.delete(key);
      e.controller.abort(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    try {
      return await abortable(e.promise, signal);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  }
}
