import { auth, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js';

/**
 * A test MCP client for the connector, built on the official SDK: the same
 * discovery, client registration, PKCE and token exchange real clients (Claude,
 * Claude Code) use. Only the browser part is handed to Playwright: instead of
 * opening a browser, the provider records the authorize URL, and the test
 * drives the consent and login pages itself.
 *
 * Nothing listens on the callback address. The test catches the redirect to
 * it with page.route() and reads the code and state from the URL.
 */

export const CALLBACK_URL = 'http://127.0.0.1:9/callback';

type FetchLike = (url: string | URL, init?: RequestInit) => Promise<Response>;

/**
 * fetch that gets past Vercel's login wall on protected previews. The header
 * is only added for the site under test, so the secret never goes elsewhere.
 */
export function previewFetch(baseURL: string): FetchLike {
  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const origin = new URL(baseURL).origin;
  return (url, init) => {
    const target = new URL(url.toString());
    if (!secret || target.origin !== origin) return fetch(url, init);
    const headers = new Headers(init?.headers);
    headers.set('x-vercel-protection-bypass', secret);
    return fetch(url, { ...init, headers });
  };
}

class TestOAuthProvider implements OAuthClientProvider {
  authorizationUrl: URL | undefined;
  private client: OAuthClientInformationMixed | undefined;
  private savedTokens: OAuthTokens | undefined;
  private verifier = '';

  /** A state with characters that break careless URL handling. */
  constructor(readonly fixedState: string) {}

  get redirectUrl() {
    return CALLBACK_URL;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: 'Virtual Bookshelf e2e test client',
      redirect_uris: [CALLBACK_URL],
      grant_types: ['authorization_code'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    };
  }

  state() {
    return this.fixedState;
  }
  clientInformation() {
    return this.client;
  }
  saveClientInformation(info: OAuthClientInformationMixed) {
    this.client = info;
  }
  tokens() {
    return this.savedTokens;
  }
  saveTokens(tokens: OAuthTokens) {
    this.savedTokens = tokens;
  }
  redirectToAuthorization(url: URL) {
    this.authorizationUrl = url;
  }
  saveCodeVerifier(verifier: string) {
    this.verifier = verifier;
  }
  codeVerifier() {
    return this.verifier;
  }
}

export interface TestMcpClient {
  /** The /oauth/authorize URL a browser should open. */
  authorizationUrl: URL;
  /** The state sent with the request; the redirect must return it unchanged. */
  state: string;
  /** Exchange the code from the redirect for a token, then connect. */
  connectWithCode(code: string): Promise<Client>;
}

/**
 * Register a client with the connector and get the authorize URL to open.
 * `baseURL` is the site under test (local dev server or a preview).
 */
export async function startConnectorAuthorization(baseURL: string): Promise<TestMcpClient> {
  const serverUrl = new URL('/api/mcp/mcp', baseURL);
  const fetchFn = previewFetch(baseURL);
  const state = `e2e+state/${Date.now()}=a&b c`;
  const provider = new TestOAuthProvider(state);

  const first = await auth(provider, { serverUrl, fetchFn });
  if (first !== 'REDIRECT' || !provider.authorizationUrl) {
    throw new Error(`Expected the connector to ask for authorization, got ${first}`);
  }

  return {
    authorizationUrl: provider.authorizationUrl,
    state,
    async connectWithCode(code: string) {
      const second = await auth(provider, { serverUrl, authorizationCode: code, fetchFn });
      if (second !== 'AUTHORIZED') throw new Error(`Token exchange did not authorize: ${second}`);

      const client = new Client({ name: 'virtual-bookshelf-e2e', version: '1.0.0' });
      await client.connect(
        new StreamableHTTPClientTransport(serverUrl, { authProvider: provider, fetch: fetchFn })
      );
      return client;
    },
  };
}

/** Call list_shelves and return the shelf names the token's account owns. */
export async function listShelfNames(client: Client): Promise<string[]> {
  const result = await client.callTool({ name: 'list_shelves', arguments: {} });
  const content = result.content as Array<{ type: string; text?: string }>;
  const text = content.find((c) => c.type === 'text')?.text ?? '[]';
  return (JSON.parse(text) as Array<{ name: string }>).map((shelf) => shelf.name);
}
