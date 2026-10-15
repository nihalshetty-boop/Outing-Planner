import type { Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import { HttpError } from './errors';
import { rateLimit } from './rateLimit';

function setup() {
  let t = 0;
  const limit = rateLimit({ max: 10, windowMs: 60_000, message: 'slow down', now: () => t });
  const call = (ip = '1.1.1.1') => {
    let error: unknown;
    limit({ ip } as Request, {} as Response, (e?: unknown) => (error = e));
    return error;
  };
  return { call, advance: (ms: number) => (t += ms) };
}

describe('rateLimit', () => {
  it('allows the limit, then blocks with a 429', () => {
    const { call } = setup();
    for (let i = 0; i < 10; i++) expect(call()).toBeUndefined();
    const blocked = call();
    expect(blocked).toBeInstanceOf(HttpError);
    expect((blocked as HttpError).status).toBe(429);
  });

  it('counts each IP separately', () => {
    const { call } = setup();
    for (let i = 0; i < 10; i++) call('1.1.1.1');
    expect(call('2.2.2.2')).toBeUndefined();
  });

  it('resets after the window', () => {
    const { call, advance } = setup();
    for (let i = 0; i < 11; i++) call();
    advance(60_000);
    expect(call()).toBeUndefined();
  });
});
