// The one place that knows whether the API can take requests. Everything else asks it (ensureReady) instead of
// polling on its own, so there is at most one availability request in flight and none once the server is ready
// (nothing here keeps a server or database awake that would otherwise suspend).
//
// health/ready answers: 200 ready · 503 «starting» (start-up, or the database briefly unavailable) with Retry-After.
// No answer at all: no internet (NetInfo) → «offline», waits for the network to return; otherwise the server is
// still waking up → keep trying with backoff, up to MAX_WAIT_MS, then «unavailable» (stops until asked again).

export type ServerPhase = "idle" | "checking" | "starting" | "ready" | "offline" | "unavailable";
export type ReadyOutcome = "ready" | "offline" | "unavailable";
export type ReadyProbe = { kind: "ready" } | { kind: "starting"; retryAfterMs?: number } | { kind: "noAnswer" };

export type AvailabilityDeps = {
  /** One GET of health/ready. Must reject with an AbortError-like error when the signal aborts. */
  probe: (signal: AbortSignal) => Promise<ReadyProbe>;
  /** Whether the device has a usable network right now. */
  isOnline: () => Promise<boolean>;
  /** Calls back when the device goes online again; returns an unsubscribe. */
  onBackOnline: (listener: () => void) => () => void;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  now: () => number;
};

export const BACKOFF_MS = [1000, 2000, 4000, 8000, 10000];
export const MAX_DELAY_MS = 15000;
/** A cold start (container and paused database) takes about 1.5 min; give it a little more before saying «unavailable». */
export const MAX_WAIT_MS = 150000;

export function nextDelay(attempt: number, retryAfterMs?: number): number {
  const backoff = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
  return Math.min(MAX_DELAY_MS, Math.max(backoff, retryAfterMs ?? 0));
}

export function createServerAvailability(deps: AvailabilityDeps) {
  let phase: ServerPhase = "idle";
  let loop: Promise<void> | null = null;
  let controller: AbortController | null = null;
  let waiters: ((outcome: ReadyOutcome) => void)[] = [];
  let stopBackOnline: (() => void) | null = null;
  const listeners = new Set<(phase: ServerPhase) => void>();

  const setPhase = (next: ServerPhase) => {
    if (next === phase) return;
    phase = next;
    listeners.forEach(listener => listener(next));
  };
  const settle = (outcome: ReadyOutcome) => {
    setPhase(outcome);
    const pending = waiters; waiters = [];
    pending.forEach(resolve => resolve(outcome));
  };
  const isAbort = (error: unknown) => (error as any)?.name === "AbortError" || (error as any)?.name === "CanceledError" || (error as any)?.code === "ERR_CANCELED";

  // Returns how the check ended; the caller frees the loop before telling anyone, so whoever reacts to the
  // outcome (a waiting screen, the network coming back) can start a new check straight away.
  async function run(signal: AbortSignal): Promise<ReadyOutcome> {
    setPhase("checking");
    const startedAt = deps.now();
    for (let attempt = 0; ; attempt++) {
      const result = await deps.probe(signal);
      if (result.kind === "ready") return "ready";
      if (result.kind === "noAnswer" && !(await deps.isOnline())) return "offline";
      setPhase("starting");
      const delay = nextDelay(attempt, result.kind === "starting" ? result.retryAfterMs : undefined);
      if (deps.now() - startedAt + delay > MAX_WAIT_MS) return "unavailable";
      await deps.sleep(delay, signal);
    }
  }

  function finish(outcome: ReadyOutcome) {
    settle(outcome);
    // Offline: try again by itself when the network returns (no polling meanwhile).
    if (outcome === "offline" && !stopBackOnline) {
      stopBackOnline = deps.onBackOnline(() => {
        stopBackOnline?.(); stopBackOnline = null;
        if (phase === "offline") start();
      });
    }
  }

  /** Starts a check unless one is running or the server is known to be ready. */
  function start() {
    if (phase === "ready" || loop) return;
    controller = new AbortController();
    const current = controller;
    const release = () => { if (controller === current) { loop = null; controller = null; } };
    loop = run(current.signal).then(
      outcome => { release(); if (!current.signal.aborted) finish(outcome); },
      error => { release(); if (!isAbort(error) && !current.signal.aborted) finish("unavailable"); },
    );
  }

  return {
    getPhase: () => phase,
    subscribe(listener: (phase: ServerPhase) => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start,
    /** Resolves when the server is ready, the device is offline, or it stayed unavailable; sends nothing if already ready. */
    ensureReady(signal?: AbortSignal): Promise<ReadyOutcome> {
      if (phase === "ready") return Promise.resolve("ready");
      return new Promise(resolve => {
        const onAbort = () => { waiters = waiters.filter(w => w !== done); resolve("unavailable"); };
        const done = (outcome: ReadyOutcome) => { signal?.removeEventListener("abort", onAbort); resolve(outcome); };
        if (signal?.aborted) return resolve("unavailable");
        signal?.addEventListener("abort", onAbort, { once: true });
        waiters.push(done);
        // A new request after «offline» or «unavailable» deserves a fresh check.
        if (!loop) { if (phase === "offline" || phase === "unavailable") setPhase("idle"); start(); }
      });
    },
    /** A request got no answer or a 503 «starting/unavailable»: the next ensureReady checks again. */
    noteUnavailable() {
      if (phase === "ready") setPhase("idle");
    },
    /** The app went to the background: stop checking (callers keep waiting until it resumes). */
    pause() {
      controller?.abort();
      loop = null; controller = null;
      if (phase === "checking" || phase === "starting") setPhase("idle");
    },
    /** The app came back: check again if anyone is waiting or the server was not known to be ready. */
    resume() {
      if (phase !== "ready" && phase !== "offline") start();
    },
  };
}

export type ServerAvailability = ReturnType<typeof createServerAvailability>;
