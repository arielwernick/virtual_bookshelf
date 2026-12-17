import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResetPasswordClient from './ResetPasswordClient';

const { resetPassword, push, params } = vi.hoisted(() => ({
  resetPassword: vi.fn(),
  push: vi.fn(),
  params: { value: new URLSearchParams() },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  useSearchParams: () => params.value,
}));

vi.mock('@/lib/auth/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth/client')>()),
  authClient: { resetPassword },
}));

function renderComponent(search = 'token=tok123') {
  params.value = new URLSearchParams(search);
  return render(<ResetPasswordClient />);
}

async function fillIn(password: string, confirm = password) {
  await userEvent.type(screen.getByLabelText('New password'), password);
  await userEvent.type(screen.getByLabelText('Confirm new password'), confirm);
  await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));
}

describe('ResetPasswordClient', () => {
  beforeEach(() => {
    resetPassword.mockReset();
    push.mockReset();
  });

  describe('Rendering', () => {
    it('shows the new password form for a link with a token', () => {
      renderComponent();
      expect(screen.getByLabelText('New password')).toBeInTheDocument();
    });

    it('offers a new link when Better Auth says the link is bad', () => {
      renderComponent('error=INVALID_TOKEN');
      expect(screen.getByRole('alert')).toHaveTextContent('This link has expired');
      expect(screen.getByRole('link', { name: 'Email me a new link' })).toHaveAttribute('href', '/forgot-password');
    });

    it('offers a new link when there is no token at all', () => {
      renderComponent('');
      expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
    });
  });

  describe('Interactions', () => {
    it('saves the password and sends the person to sign in', async () => {
      resetPassword.mockResolvedValue({ data: { status: true }, error: null });
      renderComponent();
      await fillIn('a-new-password');
      expect(resetPassword).toHaveBeenCalledWith({ newPassword: 'a-new-password', token: 'tok123' });
      expect(push).toHaveBeenCalledWith('/login?reset=1');
    });
  });

  describe('Edge Cases', () => {
    it('catches a mismatch before sending', async () => {
      renderComponent();
      await fillIn('a-new-password', 'something-else');
      expect(resetPassword).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
    });

    it('catches a short password before sending', async () => {
      renderComponent();
      await fillIn('12345');
      expect(resetPassword).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('at least 6 characters');
    });

    it('switches to the expired message when the token was already used', async () => {
      resetPassword.mockResolvedValue({ data: null, error: { code: 'INVALID_TOKEN', status: 400 } });
      renderComponent();
      await fillIn('a-new-password');
      expect(await screen.findByRole('link', { name: 'Email me a new link' })).toBeInTheDocument();
      expect(push).not.toHaveBeenCalled();
    });
  });
});
