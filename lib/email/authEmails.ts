/**
 * The account emails (issue #268): password reset, email verification and
 * the one welcome email. Each builder returns an `EmailMessage` for
 * `sendEmail`; Better Auth decides when they go out (see lib/auth/config.ts).
 *
 * Copy rules, from the Dec 2, 2026 research (Litmus, Postmark, Userpilot):
 * - Plain subject that says what the email is for. Not clever.
 * - Say whose account it is: greet by username, name the address.
 * - One button with a verb. The raw link only as a fallback below it.
 * - Say when the link expires and how to get a new one.
 * - Tell people who didn't ask what it means for them and what to do.
 * - Short. One job per email. The welcome leads with the first step.
 *
 * Plain text is the main part. The HTML part is the same words with the
 * button, so it reads the same in any inbox.
 */

import type { EmailMessage } from './send';

/** Matches Better Auth's settings in lib/auth/config.ts. */
export const RESET_LINK_HOURS = 1;
export const VERIFY_LINK_HOURS = 24;

/** The one call to action in the welcome email (issue #268). */
export const WELCOME_CALL_TO_ACTION = 'Put your first three things on your shelf.';

/** Replies to the welcome email reach the project inbox. */
export const REPLY_TO = 'hello@virtualbookshelf.app';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hours(count: number): string {
  return count === 1 ? '1 hour' : `${count} hours`;
}

function greeting(username?: string | null): string {
  return username ? `Hi ${username},` : 'Hi,';
}

/**
 * Paragraphs before the button, the button, paragraphs after it, and a
 * signature. Text and HTML are built from the same pieces.
 */
interface EmailBody {
  before: string[];
  button: { label: string; url: string };
  after: string[];
  signature?: string[];
}

function renderText({ before, button, after, signature }: EmailBody): string {
  return [
    ...before,
    `${button.label}:\n${button.url}`,
    ...after,
    ...(signature ? [signature.join('\n')] : []),
  ].join('\n\n');
}

function renderHtml({ before, button, after, signature }: EmailBody): string {
  const paragraph = (text: string, style = '') =>
    `<p style="margin:0 0 16px;line-height:1.5;${style}">${escapeHtml(text)}</p>`;
  const url = escapeHtml(button.url);
  return [
    '<!doctype html><html><body style="margin:0;padding:24px;background:#f9fafb">',
    '<div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border-radius:8px;',
    'font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;color:#111827">',
    ...before.map((text) => paragraph(text)),
    `<p style="margin:24px 0"><a href="${url}" style="display:inline-block;padding:12px 20px;background:#111827;`,
    `color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">${escapeHtml(button.label)}</a></p>`,
    ...after.map((text) => paragraph(text, 'font-size:14px;color:#4b5563')),
    ...(signature ? [paragraph(signature.join('\n'), 'white-space:pre-line')] : []),
    `<p style="margin:24px 0 0;font-size:12px;color:#9ca3af;word-break:break-all">Button not working? Paste this link into your browser: ${url}</p>`,
    '</div></body></html>',
  ].join('');
}

function build(fields: Omit<EmailMessage, 'text' | 'html'>, body: EmailBody): EmailMessage {
  return { ...fields, text: renderText(body), html: renderHtml(body) };
}

export function passwordResetEmail({
  to,
  url,
  token,
  username,
  forgotPasswordUrl,
}: {
  to: string;
  url: string;
  token: string;
  username?: string | null;
  /** Where to ask for a fresh link once this one expires. */
  forgotPasswordUrl: string;
}): EmailMessage {
  return build(
    {
      to,
      subject: 'Reset your Virtual Bookshelf password',
      // One per link, so a retry inside Resend's 24 hours can't send it twice.
      idempotencyKey: `password-reset/${token}`,
    },
    {
      before: [
        greeting(username),
        `Someone asked to reset the password for the Virtual Bookshelf account on ${to}. If that was you, choose a new one here:`,
      ],
      button: { label: 'Choose a new password', url },
      after: [
        `The link works once and expires in ${hours(RESET_LINK_HOURS)}. Need another? Ask again at ${forgotPasswordUrl}`,
        "Didn't ask for this? Ignore this email. Your password stays the same, and it can't be changed without this link.",
      ],
    }
  );
}

export function verificationEmail({
  to,
  url,
  token,
  username,
}: {
  to: string;
  url: string;
  token: string;
  username?: string | null;
}): EmailMessage {
  return build(
    {
      to,
      subject: 'Confirm your email for Virtual Bookshelf',
      idempotencyKey: `verify-email/${token}`,
    },
    {
      before: [greeting(username), `One click to confirm that ${to} is yours.`],
      button: { label: 'Confirm my email', url },
      after: [
        `Your shelf works fine in the meantime. Confirming means a password reset will reach you if you ever need one. The link expires in ${hours(VERIFY_LINK_HOURS)}.`,
        "Didn't sign up for Virtual Bookshelf? Ignore this email.",
      ],
    }
  );
}

export function welcomeEmail({
  to,
  userId,
  username,
  dashboardUrl,
}: {
  to: string;
  userId: string;
  username?: string | null;
  dashboardUrl: string;
}): EmailMessage {
  return build(
    {
      to,
      subject: 'Your shelf is ready',
      replyTo: REPLY_TO,
      // One per user, as a second guard behind users.welcome_sent_at.
      idempotencyKey: `welcome/${userId}`,
    },
    {
      before: [
        greeting(username),
        `Your shelf is ready. ${WELCOME_CALL_TO_ACTION}`,
        'Pick things you would happily lend a friend: the book you keep recommending, the podcast you never skip, the album you play start to finish.',
      ],
      button: { label: 'Add my first three', url: dashboardUrl },
      after: [
        'Three is enough to see how it looks. When you like it, share the link or embed it anywhere.',
        'Stuck, or have an idea? Reply to this email.',
      ],
      // Signed as the site, not a person (decided Dec 2, 2026).
      signature: ['Virtual Bookshelf'],
    }
  );
}
