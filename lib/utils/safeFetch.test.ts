import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import zlib from 'node:zlib';
import type { AddressInfo } from 'node:net';
import {
  assertFetchableUrl,
  createCheckedLookup,
  isPublicAddress,
  PUBLIC_ONLY,
  type FetchPolicy,
  safeFetchHtml,
  SafeFetchError,
} from './safeFetch';

async function expectCode(promise: Promise<unknown>, code: SafeFetchError['code']) {
  await expect(promise).rejects.toMatchObject({ name: 'SafeFetchError', code });
}

describe('isPublicAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '198.18.0.1',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:10.0.0.1',
    '64:ff9b::a00:1',
    '2001:db8::1',
    '2002:7f00:1::1',
    '2001:0:4136:e378::1',
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(['93.184.216.34', '8.8.8.8', '1.1.1.1', '172.32.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])(
    'allows %s',
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    }
  );

  it('refuses things that are not addresses', () => {
    expect(isPublicAddress('example.com')).toBe(false);
    expect(isPublicAddress('')).toBe(false);
  });
});

describe('assertFetchableUrl', () => {
  it('accepts ordinary web URLs', () => {
    expect(assertFetchableUrl('https://www.npr.org/2024/story').hostname).toBe('www.npr.org');
    expect(assertFetchableUrl('http://example.com:80/').hostname).toBe('example.com');
    expect(assertFetchableUrl('https://example.com:443/').hostname).toBe('example.com');
  });

  it.each([
    ['not a url', 'invalid_url'],
    ['ftp://example.com/file', 'invalid_url'],
    ['file:///etc/passwd', 'invalid_url'],
    ['javascript:alert(1)', 'invalid_url'],
    ['https://user:pass@example.com/', 'invalid_url'],
    ['https://example.com:8080/', 'blocked_address'],
    ['http://localhost/', 'blocked_address'],
    ['http://intranet/', 'blocked_address'],
    ['http://127.0.0.1/', 'blocked_address'],
    ['http://127.1/', 'blocked_address'],
    ['http://2130706433/', 'blocked_address'],
    ['http://0x7f000001/', 'blocked_address'],
    ['http://169.254.169.254/latest/meta-data/', 'blocked_address'],
    ['http://10.0.0.5/', 'blocked_address'],
    ['http://[::1]/', 'blocked_address'],
    ['http://[::ffff:127.0.0.1]/', 'blocked_address'],
  ])('refuses %s', (url, code) => {
    expect(() => assertFetchableUrl(url)).toThrow(expect.objectContaining({ code }));
  });
});

describe('publicOnlyLookup', () => {
  it('refuses a name that resolves to a private address', async () => {
    const err = await new Promise<Error | null>((resolve) =>
      createCheckedLookup()('localhost', { all: true }, (e) => resolve(e))
    );
    expect(err).toMatchObject({ code: 'blocked_address' });
  });

  it('answers in the shape asked for when every address is allowed', async () => {
    const lookup = createCheckedLookup({ isAllowedAddress: () => true, isAllowedPort: () => true });
    const all = await new Promise<unknown>((resolve) =>
      lookup('localhost', { all: true }, (_e, addresses) => resolve(addresses))
    );
    const one = await new Promise<unknown>((resolve) =>
      lookup('localhost', {}, (_e, address) => resolve(address))
    );
    expect(Array.isArray(all)).toBe(true);
    expect(typeof one).toBe('string');
  });
});

describe('safeFetchHtml against a local server', () => {
  let server: http.Server;
  let base: string;
  const routes: Record<string, (req: http.IncomingMessage, res: http.ServerResponse) => void> = {
    '/page': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><head><title>Hello – world</title></head><body>hi</body></html>');
    },
    '/gzip': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Encoding': 'gzip' });
      res.end(zlib.gzipSync('<html><head><title>Zipped</title></head></html>'));
    },
    '/latin1': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=iso-8859-1' });
      res.end(Buffer.from('<head><title>Caf\xe9</title></head>', 'latin1'));
    },
    '/redirect': (_req, res) => {
      res.writeHead(302, { Location: '/page' });
      res.end();
    },
    '/loop': (_req, res) => {
      res.writeHead(301, { Location: '/loop' });
      res.end();
    },
    '/to-private': (_req, res) => {
      res.writeHead(302, { Location: 'http://127.0.0.2/' });
      res.end();
    },
    '/to-file': (_req, res) => {
      res.writeHead(302, { Location: 'file:///etc/passwd' });
      res.end();
    },
    '/pdf': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.end('%PDF-1.4');
    },
    '/missing': (_req, res) => {
      res.writeHead(404, { 'Content-Type': 'text/html' });
      res.end('nope');
    },
    '/huge': (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.write('<html><body>');
      // No </head>, so only the byte cap stops the read
      for (let i = 0; i < 200; i++) res.write('x'.repeat(10_000));
      res.end();
    },
    '/slow': () => {
      // never answers
    },
  };

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      // Own keys only, so a path like /toString can't reach Object.prototype
      const handler = Object.hasOwn(routes, req.url ?? '') ? routes[req.url ?? ''] : undefined;
      if (handler) handler(req, res);
      else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  // A policy that allows 127.0.0.1 and any port, and nothing else: 127.0.0.2
  // stays refused, standing in for "a private address".
  const testServer: FetchPolicy = {
    isAllowedAddress: (a) => a === '127.0.0.1',
    isAllowedPort: () => true,
  };

  it('refuses the local server with the default policy', async () => {
    await expectCode(safeFetchHtml(`${base}/page`), 'blocked_address');
  });

  it('keeps the default policy frozen', () => {
    expect(Object.isFrozen(PUBLIC_ONLY)).toBe(true);
    expect(() => {
      (PUBLIC_ONLY as { isAllowedAddress: unknown }).isAllowedAddress = () => true;
    }).toThrow();
  });

  it('reads an HTML page', async () => {
    const page = await safeFetchHtml(`${base}/page`, { policy: testServer });
    expect(page.status).toBe(200);
    expect(page.body).toContain('<title>Hello – world</title>');
  });

  it('decompresses gzip and honors the charset', async () => {
    expect((await safeFetchHtml(`${base}/gzip`, { policy: testServer })).body).toContain('Zipped');
    expect((await safeFetchHtml(`${base}/latin1`, { policy: testServer })).body).toContain('Café');
  });

  it('follows a redirect and reports the final URL', async () => {
    const page = await safeFetchHtml(`${base}/redirect`, { policy: testServer });
    expect(page.url).toBe(`${base}/page`);
  });

  it('stops after too many redirects', async () => {
    await expectCode(safeFetchHtml(`${base}/loop`, { policy: testServer }), 'too_many_redirects');
  });

  it('refuses a redirect to a private address or another scheme', async () => {
    await expectCode(safeFetchHtml(`${base}/to-private`, { policy: testServer }), 'blocked_address');
    await expectCode(safeFetchHtml(`${base}/to-file`, { policy: testServer }), 'invalid_url');
  });

  it('refuses pages that are not HTML, and error statuses', async () => {
    await expectCode(safeFetchHtml(`${base}/pdf`, { policy: testServer }), 'not_html');
    await expectCode(safeFetchHtml(`${base}/missing`, { policy: testServer }), 'http_error');
  });

  it('reads no more than the byte cap', async () => {
    const page = await safeFetchHtml(`${base}/huge`, { maxBytes: 50_000, policy: testServer });
    expect(page.body.length).toBeLessThanOrEqual(50_000);
  });

  it('gives up at the deadline', async () => {
    await expectCode(safeFetchHtml(`${base}/slow`, { timeoutMs: 200, policy: testServer }), 'timeout');
  });
});
