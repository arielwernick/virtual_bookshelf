import { describe, it, expect } from 'vitest';
import {
  REPLY_TO,
  WELCOME_CALL_TO_ACTION,
  EMAIL_COLORS,
  EMAIL_LOGO_URL,
  EMAIL_PLANK,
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

    it('says what it is in the subject, and never claims a shelf already exists', () => {
      expect(message.subject).toBe('Welcome to Virtual Bookshelf');
      // Signing up doesn't create a shelf; the dashboard asks for the first one.
      expect(message.subject).not.toMatch(/shelf is ready/i);
      expect(message.text).not.toMatch(/shelf is ready/i);
    });

    it('has one call to action, a button linked to the dashboard', () => {
      expect(message.text).toContain(WELCOME_CALL_TO_ACTION);
      expect(message.text).toContain('Create my first shelf:\nhttps://virtualbookshelf.app/dashboard');
      expect(message.html).toContain('href="https://virtualbookshelf.app/dashboard"');
      expect(message.html).toContain('>Create my first shelf</a>');
      expect(message.html?.match(/<a /g)).toHaveLength(1);
    });

    it('names the call to action once, without the old "first three" rule', () => {
      expect(message.text.split(WELCOME_CALL_TO_ACTION)).toHaveLength(2);
      expect(message.text).not.toMatch(/three/i);
    });

    it('opens with the coffee table, then three ways to use a shelf', () => {
      expect(message.text).toContain('their bookshelf, or the coffee table');
      const bullets = message.text.split('\n').filter((line) => line.startsWith('- '));
      expect(bullets).toEqual([
        expect.stringContaining('- Show a little personality.'),
        expect.stringContaining('- Make a list of links worth clicking.'),
        expect.stringContaining('- Share what taught you something.'),
      ]);
      expect(message.html).toContain('<strong>Show a little personality.</strong>');
      // The list comes before the button, so the button follows the reasons.
      expect(message.text.indexOf('Share what taught you')).toBeLessThan(
        message.text.indexOf(WELCOME_CALL_TO_ACTION)
      );
    });

    it('has a hidden preview line in the HTML, not in the plain text', () => {
      expect(message.html).toMatch(/<div style="display:none[^>]*>A shelf for the things you love/);
      expect(message.text).not.toContain('A shelf for the things you love');
    });

    it('carries the same words in the plain-text and HTML parts', () => {
      for (const line of message.text.split('\n')) {
        if (!line) continue;
        const words = line.replace(/^- /, '').replace(/:$/, '');
        // List items are a bold lead-in and the rest, so check each half.
        for (const sentence of words.split(/(?<=\.) (?=[A-Z])/)) {
          expect(message.html).toContain(escapeHtml(sentence));
        }
      }
    });

    it('opens with a headline, then greets by username, or without one when there is none', () => {
      expect(message.text.startsWith('Welcome to Virtual Bookshelf\n\nHi reader,')).toBe(true);
      expect(message.html).toMatch(/<h1[^>]*>Welcome to Virtual Bookshelf<\/h1>/);
      const anonymous = welcomeEmail({ to: 'a@example.com', userId: 'u', dashboardUrl: 'https://x.test/dashboard' });
      expect(anonymous.text).toContain('\n\nHi,\n\n');
    });

    it('can only go out once per user at Resend, and invites a reply', () => {
      expect(message.idempotencyKey).toBe('welcome/user-1');
      expect(message.replyTo).toBe(REPLY_TO);
      expect(message.text).toContain("I'd love to see it. Just reply.");
    });

    it('is signed by Ariel, for Virtual Bookshelf', () => {
      expect(message.text.endsWith('Just reply.\n\n— Ariel\nVirtual Bookshelf')).toBe(true);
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
  describe('layout', () => {
    const { html } = welcomeEmail({
      to: 'a@example.com',
      userId: 'u',
      username: 'reader',
      dashboardUrl: 'https://x.test/dashboard',
    });

    it('lays out with tables, so Outlook for Windows renders it', () => {
      expect(html).toContain('<table role="presentation"');
      expect(html).not.toContain('<div style="max-width');
    });

    it('uses the site\'s gray ink and dark button, inverted for inboxes in dark mode', () => {
      expect(html).toContain('<meta name="color-scheme" content="light dark">');
      expect(EMAIL_COLORS.light.button).toBe('#101828');
      expect(html).toContain(`background:${EMAIL_COLORS.light.button}`);
      expect(html).toContain('@media (prefers-color-scheme: dark)');
      expect(html).toContain(`.vb-button{background:${EMAIL_COLORS.dark.button}!important}`);
      expect(html).toContain('font-family:Arial,Helvetica,sans-serif');
    });

    it('stands the card on the amber shelf plank, the one warm touch, never used for text', () => {
      const plank = html?.match(/<td class="vb-plank"[^>]*>/)?.[0] ?? '';
      expect(plank).toContain(`background:${EMAIL_PLANK.base}`);
      expect(plank).toContain(
        `linear-gradient(90deg,${EMAIL_PLANK.base},${EMAIL_PLANK.highlight},${EMAIL_PLANK.base})`
      );
      // Plank right after the card, so the card sits on it.
      expect(html?.indexOf('vb-plank')).toBeGreaterThan(html?.indexOf('Create my first shelf') ?? Infinity);
      expect(html).not.toContain(`color:${EMAIL_PLANK.base}`);
      expect(html).not.toContain(`color:${EMAIL_PLANK.highlight}`);
    });

    it('shows the logo beside the wordmark, which carries the name with images off', () => {
      expect(html).toContain(`<img src="${EMAIL_LOGO_URL}" width="28" height="28" alt=""`);
      expect(html).toMatch(/>Virtual Bookshelf<\/td>/);
      expect(html?.match(/<img /g)).toHaveLength(1);
    });
  });
});
