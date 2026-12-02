import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const push = vi.fn();
let searchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => searchParams,
}));
vi.mock('@/lib/auth/client', () => ({
  authClient: {
    signIn: {
      username: vi.fn(),
      email: vi.fn(),
      social: vi.fn(),
    },
  },
  friendlyAuthError: (_e: unknown, fallback: string) => fallback,
}));

import LoginClient from './LoginClient';
import { authClient } from '@/lib/auth/client';
import { loginUrlForAuthorize } from '@/lib/utils/oauth';

const AUTHORIZE_PARAMS = {
  response_type: 'code',
  client_id: 'client-1',
  redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
  state: 'state+with/odd=chars',
  code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  code_challenge_method: 'S256',
};

function renderComponent(returnTo: string | null) {
  searchParams = new URLSearchParams(returnTo === null ? '' : { returnTo });
  return render(<LoginClient />);
}

async function signIn() {
  await userEvent.type(screen.getByLabelText(/username/i), 'rocco');
  await userEvent.type(screen.getByLabelText(/password/i), 'correct horse');
  await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
}

describe('LoginClient returnTo', () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(authClient.signIn.username).mockReset().mockResolvedValue({ error: null } as never);
    vi.mocked(authClient.signIn.email).mockReset().mockResolvedValue({ error: null } as never);
    vi.mocked(authClient.signIn.social).mockReset().mockResolvedValue({ error: null } as never);
  });

  describe('Interactions', () => {
    it('returns to the exact authorize request after signing in', async () => {
      const returnTo = new URL(loginUrlForAuthorize(AUTHORIZE_PARAMS), 'https://x.test').searchParams.get(
        'returnTo'
      );
      renderComponent(returnTo);

      await signIn();

      expect(push).toHaveBeenCalledWith(returnTo);
    });

    it('passes the same return path to Google sign-in', async () => {
      const returnTo = '/oauth/authorize?client_id=client-1&state=s';
      renderComponent(returnTo);

      await userEvent.click(screen.getByRole('button', { name: /google/i }));

      expect(authClient.signIn.social).toHaveBeenCalledWith(
        expect.objectContaining({ callbackURL: returnTo })
      );
    });
  });

  describe('Edge Cases', () => {
    it.each([
      'https://evil.example/oauth/authorize?client_id=x',
      '//evil.example/steal',
      'javascript:alert(1)',
    ])('refuses to return to %s and goes to the dashboard instead', async (returnTo) => {
      renderComponent(returnTo);

      await signIn();

      expect(push).toHaveBeenCalledWith('/dashboard');
    });
  });
});

describe('LoginClient password reset (#268)', () => {
  function renderWith(search: string) {
    searchParams = new URLSearchParams(search);
    return render(<LoginClient />);
  }

  it('links to password reset', () => {
    renderWith('');
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  });

  it('confirms a password change after a reset', () => {
    renderWith('reset=1');
    expect(screen.getByRole('status')).toHaveTextContent('Your password is changed');
  });

  it('shows no confirmation on a normal visit', () => {
    renderWith('');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
