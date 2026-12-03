import { createServer, type Server } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiBlobRequest,
  apiRequest,
  clearAuthToken,
  getAuthToken,
  setApiBaseUrl,
  setAuthToken,
  setUnauthorizedHandler,
} from './services/api';
import { tasksApi } from './services/tasks';

let server: Server;
let origin: string;
let bodyStarted = false;

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === '/stall') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.write('{"pending":');
      bodyStarted = true;
      return; // Headers arrive; body deliberately never finishes.
    }
    if (request.url === '/invalid') {
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.end('<html>Proxy response</html>');
    } else if (request.url === '/unavailable') {
      response.writeHead(503, { 'Content-Type': 'text/html' });
      response.end('<html>Unavailable</html>');
    } else if (request.url === '/unauthorized') {
      response.writeHead(401, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ detail: 'Session expired' }));
    } else {
      response.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      response.end('# Evidence\nUnicode: café');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test server port');
  origin = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});
beforeEach(() => {
  setApiBaseUrl(origin);
  clearAuthToken();
});
afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
  clearAuthToken();
  setApiBaseUrl('');
});

describe('HTTP response resilience', () => {
  it('times out a real streamed body after receiving headers', async () => {
    bodyStarted = false;
    await expect(apiRequest('/stall', { timeoutMs: 400 })).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('timed out'),
    });
    expect(bodyStarted).toBe(true);
  });

  it('does not accept a proxy HTML success response as saved data', async () => {
    await expect(apiRequest('/invalid')).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('incomplete or invalid'),
    });
  });

  it('keeps a known HTTP failure when its error body is not JSON', async () => {
    await expect(apiRequest('/unavailable')).rejects.toMatchObject({ status: 503 });
  });

  it('distinguishes explicit cancellation from a timeout', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(apiRequest('/stall', { signal: controller.signal })).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('cancelled'),
    });
  });

  it('reads exported evidence through the shared bounded request', async () => {
    const blob = await apiBlobRequest('/evidence');
    expect(await blob.text()).toBe('# Evidence\nUnicode: café');
  });

  it('expires the current session on an unauthorized export', async () => {
    const expired = vi.fn();
    setAuthToken('old-fixture-token');
    setUnauthorizedHandler(expired);
    await expect(apiBlobRequest('/unauthorized')).rejects.toMatchObject({ status: 401 });
    expect(getAuthToken()).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('does not let a late 401 clear a newer login', async () => {
    let finish!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      ),
    );
    const expired = vi.fn();
    setUnauthorizedHandler(expired);
    setAuthToken('old-fixture-token');
    const result = apiRequest('/private');
    setAuthToken('new-fixture-token');
    finish(new Response('{"detail":"Expired"}', { status: 401 }));
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(getAuthToken()).toBe('new-fixture-token');
    expect(expired).not.toHaveBeenCalled();
  });

  it('retains the original guidance request key after an invalid success body', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>Proxy response</html>', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"status":"succeeded"}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    await expect(tasksApi.generate('invalid-body-fixture', 3)).rejects.toMatchObject({ status: 0 });
    await tasksApi.generate('invalid-body-fixture', 4);
    const first = fetcher.mock.calls[0][1];
    const second = fetcher.mock.calls[1][1];
    expect(first.headers.get('Idempotency-Key')).toBe(second.headers.get('Idempotency-Key'));
    expect(JSON.parse(second.body).expected_revision).toBe(3);
  });
});
