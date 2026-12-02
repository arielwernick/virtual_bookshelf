import { describe, it, expect } from 'vitest';
import {
  REPLY_TO,
  WELCOME_CALL_TO_ACTION,
  escapeHtml,
  passwordResetEmail,
  verificationEmail,
  welcomeEmail,
} from './authEmails';

const RESET_URL = 'https://virtualbookshelf.app/api/auth/reset-password/tok123?callbackURL=%2Freset-password';

describe('account emails', () => {
  describe('passwordResetEmail', () => {
    const message = passwordResetEmail({
      to: 'a@example.com',
      url: RESET_URL,
      token: 'tok123',
      username: 'reader',
      forgotPasswordUrl: 'https://virtualbookshelf.app/forgot-password',
    });

    it('has a plain subject and names the account it is for', () => {
      expect(message.subject).toBe('Reset your Virtual Bookshelf password');
      expect(message.text.startsWith('Hi reader,')).toBe(true);
      expect(message.text).toContain('account on a@example.com');
    });

    it('has one button, says when it expires and where to get another', () => {
      expect(message.html?.match(/<a /g)).toHaveLength(1);
      expect(message.html).toContain('>Choose a new password</a>');
      expect(message.text).toContain(RESET_URL);
      expect(message.text).toContain('expires in 1 hour');
      expect(message.text).toContain('https://virtualbookshelf.app/forgot-password');
    });

    it('tells someone who did not ask that nothing changed', () => {
      expect(message.text).toContain("Didn't ask for this? Ignore this email. Your password stays the same");
    });

    it('uses one idempotency key per link', () => {
      expect(message.idempotencyKey).toBe('password-reset/tok123');
    });
  });

  describe('verificationEmail', () => {
    const message = verificationEmail({
      to: 'a@example.com',
      url: 'https://virtualbookshelf.app/api/auth/verify-email?token=t',
      token: 't',
      username: 'reader',
    });

    it('names the address and says the shelf works before confirming', () => {
      expect(message.subject).toBe('Confirm your email for Virtual Bookshelf');
      expect(message.text).toContain('confirm that a@example.com is yours');
      expect(message.text).toContain('Your shelf works fine in the meantime');
      expect(message.text).toContain('24 hours');
      expect(message.html).toContain('>Confirm my email</a>');
      expect(message.idempotencyKey).toBe('verify-email/t');
    });
  });

  describe('welcomeEmail', () => {
    const message = welcomeEmail({
      to: 'a@example.com',
      userId: 'user-1',
      username: 'reader',
      dashboardUrl: 'https://virtualbookshelf.app/dashboard',
    });

    it('leads with the one call to action, linked to the dashboard', () => {
      expect(message.subject).toBe('Your shelf is ready');
      expect(message.text).toContain(`Your shelf is ready. ${WELCOME_CALL_TO_ACTION}`);
      expect(message.html).toContain('href="https://virtualbookshelf.app/dashboard"');
      expect(message.html?.match(/<a /g)).toHaveLength(1);
    });

    it('greets by username, and without one when there is none', () => {
      expect(message.text.startsWith('Hi reader,')).toBe(true);
      const anonymous = welcomeEmail({ to: 'a@example.com', userId: 'u', dashboardUrl: 'https://x.test/dashboard' });
      expect(anonymous.text.startsWith('Hi,')).toBe(true);
    });

    it('can only go out once per user at Resend, and replies reach a person', () => {
      expect(message.idempotencyKey).toBe('welcome/user-1');
      expect(message.replyTo).toBe(REPLY_TO);
      expect(message.text).toContain('Reply to this email');
    });

    it('is signed as the site, not a person', () => {
      expect(message.text.endsWith('Reply to this email.\n\nVirtual Bookshelf')).toBe(true);
    });

    it('escapes the username in the HTML part', () => {
      const tricky = welcomeEmail({
        to: 'a@example.com',
        userId: 'u',
        username: '<script>',
        dashboardUrl: 'https://x.test/dashboard',
      });
      expect(tricky.html).not.toContain('<script>');
      expect(tricky.html).toContain(escapeHtml('<script>'));
    });
  });
});
