import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/lib/db/queries', () => ({ getOAuthClientByClientId: vi.fn() }));
vi.mock('@/components/oauth/SwitchAccountButton', () => ({
  SwitchAccountButton: ({ loginUrl }: { loginUrl: string }) => (
    <button data-login-url={loginUrl}>Not you? Use a different account</button>
  ),
}));

import AuthorizePage from './page';
import { getCurrentUser } from '@/lib/auth/session';
import { getOAuthClientByClientId } from '@/lib/db/queries';
import { loginUrlForAuthorize } from '@/lib/utils/oauth';

const REDIRECT_URI = 'https://claude.ai/api/mcp/auth_callback';

function createMockParams(overrides: Record<string, string | undefined> = {}) {
  return {
    response_type: 'code',
    client_id: 'client-1',
    redirect_uri: REDIRECT_URI,
    state: 'state+with/odd=chars',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
    ...overrides,
  };
}

function createMockUser(overrides: Partial<{ userId: string; username: string | null; email: string }> = {}) {
  return { userId: 'user-1', username: 'rocco', email: 'rocco@example.com', ...overrides };
}

async function renderComponent(params = createMockParams()) {
  const element = await AuthorizePage({ searchParams: Promise.resolve(params) });
  return render(element);
}

describe('/oauth/authorize consent page', () => {
  beforeEach(() => {
    vi.mocked(getOAuthClientByClientId).mockReset().mockResolvedValue({
      client_id: 'client-1',
      client_name: 'Claude',
      redirect_uris: [REDIRECT_URI],
    } as never);
    vi.mocked(getCurrentUser).mockReset().mockResolvedValue(createMockUser());
  });

  describe('Rendering', () => {
    it('names the account being connected, username first with the email under it', async () => {
      await renderComponent();

      const account = screen.getByRole('region', { name: 'Account being connected' });
      expect(account).toHaveTextContent('rocco');
      expect(account).toHaveTextContent('rocco@example.com');
      expect(account).toHaveTextContent('R');
    });

    it('falls back to the email when there is no username', async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(createMockUser({ username: null }));
      await renderComponent();

      const account = screen.getByRole('region', { name: 'Account being connected' });
      expect(account).toHaveTextContent('rocco@example.com');
    });

    it('lists only what the connector can do: no "edit" yet (#333)', async () => {
      await renderComponent();

      expect(screen.getByText('Create shelves and add, rate or remove items')).toBeInTheDocument();
      expect(screen.queryByText(/edit/i)).not.toBeInTheDocument();
    });
  });

  describe('Where access is sent', () => {
    function mockClient(redirectUri: string) {
      vi.mocked(getOAuthClientByClientId).mockResolvedValue({
        client_id: 'client-1',
        client_name: 'Claude',
        redirect_uris: [redirectUri],
      } as never);
      return renderComponent(createMockParams({ redirect_uri: redirectUri }));
    }

    it('shows the real address, whatever name the application chose', async () => {
      await mockClient('https://claude.ai@not-claude.example/callback');

      const destination = screen.getByRole('region', { name: 'Where access is sent' });
      expect(destination).toHaveTextContent('not-claude.example');
      expect(destination).not.toHaveTextContent('claude.ai');
      expect(destination).toHaveTextContent('Applications choose their own name');
    });

    it('says when the application runs on this computer', async () => {
      await mockClient('http://localhost:4321/callback');

      const destination = screen.getByRole('region', { name: 'Where access is sent' });
      expect(destination).toHaveTextContent('localhost:4321');
      expect(destination).toHaveTextContent('running on your own computer');
    });
  });

  describe('Interactions', () => {
    it('gives the switch button a login URL that returns to this exact request', async () => {
      const params = createMockParams();
      await renderComponent(params);

      const button = screen.getByRole('button', { name: 'Not you? Use a different account' });
      expect(button).toHaveAttribute('data-login-url', loginUrlForAuthorize(params));
    });

    it('sends a signed-out visitor to the same login URL', async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(null);
      const params = createMockParams();

      await expect(renderComponent(params)).rejects.toThrow(`REDIRECT:${loginUrlForAuthorize(params)}`);
    });
  });

  describe('Edge Cases', () => {
    it('never offers a switch for an unknown client or redirect URI', async () => {
      vi.mocked(getOAuthClientByClientId).mockResolvedValue(null);
      await renderComponent();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(screen.getByText('Authorization error')).toBeInTheDocument();
    });

    it('keeps the hidden form fields the token exchange needs', async () => {
      const params = createMockParams();
      const { container } = await renderComponent(params);

      const value = (name: string) =>
        (container.querySelector(`input[name="${name}"]`) as HTMLInputElement | null)?.value;
      expect(value('client_id')).toBe(params.client_id);
      expect(value('redirect_uri')).toBe(params.redirect_uri);
      expect(value('code_challenge')).toBe(params.code_challenge);
      expect(value('state')).toBe(params.state);
    });
  });
});
