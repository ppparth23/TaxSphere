import assert from 'node:assert/strict';
import test from 'node:test';
import { BackendApiError, backendAuthApi, storageApi } from './api.ts';

test('backendAuthApi handles register, login, me, invalid credentials, expired tokens, and backend unavailable', async () => {
  const sessionStore = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: {
      getItem: (k: string) => sessionStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        sessionStore.set(k, v);
      },
      removeItem: (k: string) => {
        sessionStore.delete(k);
      },
    },
    configurable: true,
  });

  const registered = new Map<string, { id: string; email: string; displayName: string; password: string }>();
  let backendUp = true;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    if (!backendUp) {
      throw new TypeError('connect ECONNREFUSED');
    }
    const url = typeof input === 'string' ? input : input.toString();
    const body = init?.body ? JSON.parse(String(init.body)) : null;

    const respond = (status: number, payload: unknown) =>
      ({
        ok: status >= 200 && status < 300,
        status,
        async text() {
          return JSON.stringify(payload);
        },
      }) as Response;

    if (url === '/api/v1/auth/register') {
      if (registered.has(body.email)) {
        return respond(409, {
          status: 409,
          error: 'EMAIL_ALREADY_REGISTERED',
          message: 'Email is already registered.',
        });
      }
      const user = {
        id: `usr-${registered.size + 1}`,
        email: body.email,
        displayName: body.displayName,
        password: body.password,
      };
      registered.set(body.email, user);
      return respond(201, {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        status: 'ACTIVE',
        createdAt: '2026-12-16T12:00:00Z',
      });
    }

    if (url === '/api/v1/auth/login') {
      const user = registered.get(body.email);
      if (!user || user.password !== body.password) {
        return respond(401, {
          status: 401,
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        });
      }
      return respond(200, {
        accessToken: `jwt-for-${user.id}`,
        tokenType: 'Bearer',
        expiresInSeconds: 900,
        expiresAt: '2026-12-16T12:15:00Z',
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          status: 'ACTIVE',
          createdAt: '2026-12-16T12:00:00Z',
        },
      });
    }

    if (url === '/api/v1/auth/me') {
      const auth = (init?.headers as Record<string, string>)?.Authorization;
      if (auth === 'Bearer expired-jwt') {
        return respond(401, {
          status: 401,
          error: 'TOKEN_EXPIRED',
          message: 'Token has expired.',
        });
      }
      if (auth === 'Bearer jwt-for-usr-1') {
        const u = registered.get('alice@example.com')!;
        return respond(200, {
          id: u.id,
          email: u.email,
          displayName: u.displayName,
          status: 'ACTIVE',
          createdAt: '2026-12-16T12:00:00Z',
        });
      }
      return respond(401, { status: 401, error: 'UNAUTHORIZED', message: 'Missing token.' });
    }

    return respond(404, { status: 404, error: 'NOT_FOUND', message: 'Not found.' });
  }) as typeof fetch;

  try {
    const created = await backendAuthApi.register({
      email: 'alice@example.com',
      password: 'Password#123',
      displayName: 'Alice',
    });
    assert.equal(created.email, 'alice@example.com');

    await assert.rejects(
      () =>
        backendAuthApi.login({
          email: 'alice@example.com',
          password: 'WrongPassword',
        }),
      (err: unknown) => err instanceof BackendApiError && err.status === 401 && err.isAuthFailure
    );

    const login = await backendAuthApi.login({
      email: 'alice@example.com',
      password: 'Password#123',
    });
    storageApi.saveAuthToken(login.accessToken);
    assert.equal(storageApi.loadAuthToken(), 'jwt-for-usr-1');

    const me = await backendAuthApi.me(storageApi.loadAuthToken()!);
    assert.equal(me.id, 'usr-1');

    await assert.rejects(
      () => backendAuthApi.me('expired-jwt'),
      (err: unknown) =>
        err instanceof BackendApiError &&
        err.code === 'TOKEN_EXPIRED' &&
        err.isAuthFailure
    );

    backendUp = false;
    await assert.rejects(
      () => backendAuthApi.health(),
      (err: unknown) =>
        err instanceof BackendApiError &&
        err.status === 503 &&
        err.isBackendUnavailable
    );

    storageApi.clearAuthToken();
    assert.equal(storageApi.loadAuthToken(), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
