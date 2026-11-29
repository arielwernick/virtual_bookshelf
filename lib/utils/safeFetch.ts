/**
 * Fetch a web page whose address came from a user, without letting that
 * address reach anything private.
 *
 * Any visitor can paste a URL (signed out on /import, too), and this module is
 * the only place the server fetches such a URL itself. It refuses anything
 * that is not a public web address:
 *
 * - http and https only, on ports 80 and 443, with no user:password part
 * - every DNS answer must be a public address; one private answer refuses all
 * - the socket connects to the address that was checked (the check runs in
 *   the connection's own `lookup`), so a second DNS answer can't swap in a
 *   private one
 * - redirects are followed by hand, and every hop is checked the same way
 * - one deadline for the whole fetch, a cap on bytes read (after
 *   decompression), and HTML responses only
 *
 * Node.js runtime only: it needs `node:dns` and real sockets.
 */

import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';
import type { Readable } from 'node:stream';

/** Why a fetch was refused or failed. `code` is stable; `message` is for logs. */
export class SafeFetchError extends Error {
  constructor(
    public readonly code:
      | 'invalid_url'
      | 'blocked_address'
      | 'too_many_redirects'
      | 'timeout'
      | 'http_error'
      | 'not_html'
      | 'network',
    message: string
  ) {
    super(message);
    this.name = 'SafeFetchError';
  }
}

export interface SafeFetchOptions {
  /** Deadline for the whole fetch, redirects included. */
  timeoutMs?: number;
  /** Bytes of (decompressed) body to read at most. */
  maxBytes?: number;
  /** Redirects to follow at most. */
  maxRedirects?: number;
  /**
   * Which addresses and ports may be reached. Defaults to PUBLIC_ONLY; only
   * tests pass anything else, to reach a local test server.
   */
  policy?: FetchPolicy;
}

/** The address and port rules a fetch is held to. */
export interface FetchPolicy {
  isAllowedAddress(address: string): boolean;
  isAllowedPort(port: string): boolean;
}

export interface SafeFetchResult {
  /** The URL the page was finally served from, after redirects. */
  url: string;
  status: number;
  contentType: string;
  /** The body as text, possibly cut short at `maxBytes` or after `</head>`. */
  body: string;
}

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MAX_BYTES = 512 * 1024;
const DEFAULT_MAX_REDIRECTS = 3;
const ALLOWED_PORTS = new Set(['', '80', '443']);
const HTML_TYPES = ['text/html', 'application/xhtml+xml'];
const USER_AGENT =
  'Mozilla/5.0 (compatible; VirtualBookshelfBot/1.0; +https://virtualbookshelf.app)';

// ---------------------------------------------------------------------------
// Address checks
// ---------------------------------------------------------------------------

const blockedV4 = new net.BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], // "this" network
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // 6to4 relay
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved, broadcast
] as const) {
  blockedV4.addSubnet(network, prefix, 'ipv4');
}

// IPv6 must be global unicast (2000::/3), minus ranges inside it that can
// carry or reach other addresses.
const globalV6 = new net.BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new net.BlockList();
for (const [network, prefix] of [
  ['2001::', 23], // IETF protocol assignments, Teredo included
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4, which embeds an IPv4 address
] as const) {
  blockedV6.addSubnet(network, prefix, 'ipv6');
}

/** The IPv4 address inside an IPv4-mapped or NAT64 IPv6 address, if any. */
function embeddedIPv4(ipv6: string): string | null {
  // The URL parser normalizes any spelling (::ffff:127.0.0.1, 0:0:..:ffff:7f00:1)
  // to compressed hex, e.g. "[::ffff:7f00:1]".
  let normalized: string;
  try {
    normalized = new URL(`http://[${ipv6}]/`).hostname.slice(1, -1).toLowerCase();
  } catch {
    return null;
  }
  const match = normalized.match(/^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!match) return null;
  const high = parseInt(match[1], 16);
  const low = parseInt(match[2], 16);
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
}

/** True only for an address on the public internet. */
export function isPublicAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return !blockedV4.check(address, 'ipv4');
  if (family === 6) {
    const v4 = embeddedIPv4(address);
    if (v4) return isPublicAddress(v4);
    return globalV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
  }
  return false;
}

/** The default, and the only policy production code uses. Frozen. */
export const PUBLIC_ONLY: FetchPolicy = Object.freeze({
  isAllowedAddress: (address: string): boolean => isPublicAddress(address),
  isAllowedPort: (port: string): boolean => ALLOWED_PORTS.has(port),
});

/**
 * Parse and check a URL's shape (not yet its DNS). Throws SafeFetchError.
 */
export function assertFetchableUrl(raw: string, policy: FetchPolicy = PUBLIC_ONLY): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SafeFetchError('invalid_url', 'Invalid URL format');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SafeFetchError('invalid_url', 'URL must use http or https');
  }
  if (url.username || url.password) {
    throw new SafeFetchError('invalid_url', 'URL must not contain credentials');
  }
  if (!policy.isAllowedPort(url.port)) {
    throw new SafeFetchError('blocked_address', `Port ${url.port} is not allowed`);
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !policy.isAllowedAddress(host)) {
    throw new SafeFetchError('blocked_address', 'Address is not public');
  }
  if (!net.isIP(host) && !host.includes('.')) {
    // "localhost", bare intranet names
    throw new SafeFetchError('blocked_address', 'Host is not a public name');
  }
  return url;
}

type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number
) => void;

/**
 * A `lookup` for http.request that resolves the name and refuses the
 * connection unless every answer passes the policy. Because the socket uses
 * the address this returns, the check and the connection can't disagree.
 */
export function createCheckedLookup(policy: FetchPolicy = PUBLIC_ONLY) {
  return function checkedLookup(
    hostname: string,
    options: { all?: boolean; family?: number | string } | number,
    callback: LookupCallback
  ): void {
    const all = typeof options === 'object' && options.all === true;
    dnsLookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
      if (err) return callback(err, all ? [] : '', 0);
      const list = addresses as LookupAddress[];
      if (list.length === 0 || list.some((a) => !policy.isAllowedAddress(a.address))) {
        const blocked = new SafeFetchError(
          'blocked_address',
          `${hostname} resolves to an address that is not public`
        ) as unknown as NodeJS.ErrnoException;
        return callback(blocked, all ? [] : '', 0);
      }
      if (all) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

interface RawResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  stream: http.IncomingMessage;
}

function requestOnce(url: URL, signal: AbortSignal, policy: FetchPolicy): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.request(
      url,
      {
        method: 'GET',
        lookup: createCheckedLookup(policy) as unknown as net.LookupFunction,
        signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept-Language': 'en',
        },
      },
      (res) => resolve({ status: res.statusCode ?? 0, headers: res.headers, stream: res })
    );
    req.on('error', reject);
    req.end();
  });
}

function decoded(res: RawResponse): Readable {
  switch ((res.headers['content-encoding'] ?? '').toString().toLowerCase()) {
    case 'gzip':
    case 'x-gzip':
      return res.stream.pipe(zlib.createGunzip());
    case 'deflate':
      return res.stream.pipe(zlib.createInflate());
    case 'br':
      return res.stream.pipe(zlib.createBrotliDecompress());
    default:
      return res.stream;
  }
}

/** Read up to maxBytes, stopping early once `</head>` has arrived. */
async function readCapped(res: RawResponse, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  const source = decoded(res);
  try {
    for await (const chunk of source) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const room = maxBytes - total;
      chunks.push(room < buf.length ? buf.subarray(0, room) : buf);
      total += Math.min(room, buf.length);
      if (total >= maxBytes || /<\/head\s*>/i.test(buf.toString('latin1'))) break;
    }
  } finally {
    res.stream.destroy();
    source.destroy();
  }
  return Buffer.concat(chunks);
}

function charsetOf(contentType: string, head: Buffer): string {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  if (fromHeader) return fromHeader;
  const sniff = head.subarray(0, 2048).toString('latin1');
  return sniff.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8';
}

function decodeText(body: Buffer, charset: string): string {
  try {
    return new TextDecoder(charset.toLowerCase()).decode(body);
  } catch {
    return new TextDecoder('utf-8').decode(body);
  }
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/**
 * GET an HTML page from a user-supplied URL, with every check above.
 * Throws SafeFetchError for anything refused or failed.
 */
export async function safeFetchHtml(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const policy = options.policy ?? PUBLIC_ONLY;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let url = assertFetchableUrl(rawUrl, policy);
    for (let hop = 0; ; hop++) {
      let res: RawResponse;
      try {
        res = await requestOnce(url, controller.signal, policy);
      } catch (error) {
        if (error instanceof SafeFetchError) throw error;
        if (controller.signal.aborted) {
          throw new SafeFetchError('timeout', `Timed out after ${timeoutMs} ms`);
        }
        throw new SafeFetchError(
          'network',
          error instanceof Error ? error.message : 'Request failed'
        );
      }

      if (REDIRECTS.has(res.status)) {
        res.stream.destroy();
        const location = res.headers.location;
        if (!location) throw new SafeFetchError('http_error', 'Redirect with no location');
        if (hop >= maxRedirects) {
          throw new SafeFetchError('too_many_redirects', `More than ${maxRedirects} redirects`);
        }
        url = assertFetchableUrl(new URL(location, url).toString(), policy);
        continue;
      }

      if (res.status < 200 || res.status >= 300) {
        res.stream.destroy();
        throw new SafeFetchError('http_error', `HTTP ${res.status}`);
      }

      const contentType = (res.headers['content-type'] ?? '').toString();
      if (!HTML_TYPES.some((type) => contentType.toLowerCase().startsWith(type))) {
        res.stream.destroy();
        throw new SafeFetchError('not_html', `Not an HTML page (${contentType || 'no type'})`);
      }

      let body: Buffer;
      try {
        body = await readCapped(res, maxBytes);
      } catch (error) {
        if (controller.signal.aborted) {
          throw new SafeFetchError('timeout', `Timed out after ${timeoutMs} ms`);
        }
        throw new SafeFetchError(
          'network',
          error instanceof Error ? error.message : 'Failed to read the page'
        );
      }

      return {
        url: url.toString(),
        status: res.status,
        contentType,
        body: decodeText(body, charsetOf(contentType, body)),
      };
    }
  } finally {
    clearTimeout(timer);
  }
}
