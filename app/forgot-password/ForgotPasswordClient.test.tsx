import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ForgotPasswordClient from './ForgotPasswordClient';

const { requestPasswordReset } = vi.hoisted(() => ({ requestPasswordReset: vi.fn() }));
vi.mock('@/lib/auth/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth/client')>()),
  authClient: { requestPasswordReset },
}));

function renderComponent() {
  return render(<ForgotPasswordClient />);
}

describe('ForgotPasswordClient', () => {
  beforeEach(() => {
    requestPasswordReset.mockReset();
  });

  describe('Rendering', () => {
    it('asks for the email on the account', () => {
      renderComponent();
      expect(screen.getByLabelText('Email')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Send reset link' })).toBeInTheDocument();
    });
  });

  describe('Interactions', () => {
    it('requests a reset that lands on /reset-password, then says to check the inbox', async () => {
      requestPasswordReset.mockResolvedValue({ data: { status: true }, error: null });
      renderComponent();

      await userEvent.type(screen.getByLabelText('Email'), ' Reader@Example.com ');
      await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

      expect(requestPasswordReset).toHaveBeenCalledWith({
        email: 'reader@example.com',
        redirectTo: '/reset-password',
      });
      expect(await screen.findByRole('status')).toHaveTextContent(
        'If an account uses reader@example.com, we sent it a link'
      );
    });
  });

  describe('Edge Cases', () => {
    it('does not send without an email address', async () => {
      renderComponent();
      await userEvent.type(screen.getByLabelText('Email'), 'reader');
      await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
      expect(requestPasswordReset).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('Enter the email address on your account');
    });

    it('explains a rate limit', async () => {
      requestPasswordReset.mockResolvedValue({ data: null, error: { status: 429 } });
      renderComponent();
      await userEvent.type(screen.getByLabelText('Email'), 'reader@example.com');
      await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
    });
  });
});
