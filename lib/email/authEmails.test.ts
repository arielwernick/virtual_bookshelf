import { describe, it, expect } from 'vitest';
import {
  WELCOME_CALL_TO_ACTION,
  escapeHtml,
  passwordResetEmail,
  verificationEmail,
  welcomeEmail,
} from './authEmails';

const RESET_URL = 'https://virtualbookshelf.app/api/auth/reset-password/tok123?callbackURL=%2Freset-password';

describe('account emails', () => {
  describe('passwordResetEmail', () => {
    it('puts the link in both parts and says how long it lasts', () => {
      const message = passwordResetEmail({ to: 'a@example.com', url: RESET_URL, token: 'tok123' });
      expect(message.to).toBe('a@example.com');
      expect(message.subject).toBe('Reset your Virtual Bookshelf password');
      expect(message.text).toContain(RESET_URL);
      expect(message.text).toContain('1 hour');
      expect(message.html).toContain(escapeHtml(RESET_URL));
    });

    it('uses one idempotency key per link', () => {
      const message = passwordResetEmail({ to: 'a@example.com', url: RESET_URL, token: 'tok123' });
      expect(message.idempotencyKey).toBe('password-reset/tok123');
    });
  });

  describe('verificationEmail', () => {
    it('says the account works before confirming', () => {
      const message = verificationEmail({
        to: 'a@example.com',
        url: 'https://virtualbookshelf.app/api/auth/verify-email?token=t',
        token: 't',
      });
      expect(message.subject).toBe('Confirm your email for Virtual Bookshelf');
      expect(message.text).toContain('24 hours');
      expect(message.text).toContain('keep using the site');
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

    it('has the one call to action, linked to the dashboard', () => {
      expect(message.text).toContain(WELCOME_CALL_TO_ACTION);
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
      expect(message.replyTo).toBe('hello@virtualbookshelf.app');
    });

    it('escapes the username in the HTML part', () => {
      const tricky = welcomeEmail({
        to: 'a@example.com',
        userId: 'u',
        username: '<script>',
        dashboardUrl: 'https://x.test/dashboard',
      });
      expect(tricky.html).not.toContain('<script>');
      expect(tricky.html).toContain('&lt;script&gt;');
    });
  });
});
