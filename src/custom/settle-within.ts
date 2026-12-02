// LiviMuse: wait for a promise, but not forever. Some Discord and network calls
// can stay pending indefinitely (discord.js waits out rate limits silently, with
// no upper bound), and anything awaiting them freezes with no error to show.

export const TIMED_OUT = Symbol('timed out');

// Resolves to the promise's value, rejects with its error, or resolves to
// TIMED_OUT after `ms`. A late rejection after timing out is swallowed, so it
// can't crash the process as an unhandled rejection.
export const settleWithin = async <T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> => {
  promise.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<typeof TIMED_OUT>(resolve => {
        timer = setTimeout(() => {
          resolve(TIMED_OUT);
        }, ms);
        timer.unref();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
