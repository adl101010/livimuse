import {EventEmitter} from 'node:events';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {formatRateLimit, startDiagnostics} from '../src/custom/diagnostics.js';
import {settleWithin, TIMED_OUT} from '../src/custom/settle-within.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('settleWithin', () => {
  it('passes a value through', async () => {
    await expect(settleWithin(Promise.resolve('done'), 1000)).resolves.toBe('done');
  });

  it('passes an error through', async () => {
    await expect(settleWithin(Promise.reject(new Error('nope')), 1000)).rejects.toThrow('nope');
  });

  it('gives up on a promise that never settles', async () => {
    vi.useFakeTimers();
    const pending = settleWithin(new Promise(() => undefined), 15_000);

    await vi.advanceTimersByTimeAsync(15_000);

    await expect(pending).resolves.toBe(TIMED_OUT);
  });

  it('ignores a rejection that arrives after giving up', async () => {
    vi.useFakeTimers();
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    let fail: (error: Error) => void = () => undefined;
    const late = new Promise((_resolve, reject) => {
      fail = reject;
    });

    const pending = settleWithin(late, 1000);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(pending).resolves.toBe(TIMED_OUT);

    fail(new Error('late'));
    await vi.advanceTimersByTimeAsync(0);

    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});

describe('rate limit logging', () => {
  it('logs the method, route and wait, but never the URL', () => {
    const rest = new EventEmitter();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    startDiagnostics({rest} as never);

    rest.emit('rateLimited', {
      global: false,
      limit: 5,
      method: 'PATCH',
      route: '/channels/:id/messages/:id',
      timeToReset: 41_250.4,
      url: 'https://discord.com/api/v10/webhooks/123/secret-interaction-token',
    });

    expect(warn).toHaveBeenCalledWith('[livimuse discord] rate limited: PATCH /channels/:id/messages/:id waiting 41250ms (limit 5)');
    expect(warn.mock.calls.flat().join(' ')).not.toContain('secret-interaction-token');
  });

  it('marks global limits', () => {
    expect(formatRateLimit({global: true, limit: 50, method: 'POST', route: '/interactions/:id/:token/callback', timeToReset: 900}))
      .toBe('[livimuse discord] rate limited: POST /interactions/:id/:token/callback waiting 900ms (limit 50, global)');
  });
});
