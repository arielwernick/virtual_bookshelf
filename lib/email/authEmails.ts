/**
 * The account emails (issue #268): password reset, email verification and
 * the one welcome email. Each builder returns an `EmailMessage` for
 * `sendEmail`; Better Auth decides when they go out (see lib/auth/config.ts).
 *
 * Plain text is the main part. The HTML part is the same words with one
 * button, so it reads the same in any inbox.
 */

import type { EmailMessage } from './send';

/** Matches Better Auth's settings in lib/auth/config.ts. */
export const RESET_LINK_HOURS = 1;
export const VERIFY_LINK_HOURS = 24;

export const WELCOME_CALL_TO_ACTION = 'Put your first three things on your shelf.';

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

/** A short HTML email: paragraphs, one button, and a footer line. */
function renderHtml({
  paragraphs,
  button,
  footer,
}: {
  paragraphs: string[];
  button: { label: string; url: string };
  footer: string;
}): string {
  const body = paragraphs
    .map((text) => `<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(text)}</p>`)
    .join('');
  const url = escapeHtml(button.url);
  return [
    '<!doctype html><html><body style="margin:0;padding:24px;background:#f9fafb">',
    '<div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border-radius:8px;',
    'font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;color:#111827">',
    body,
    `<p style="margin:24px 0"><a href="${url}" style="display:inline-block;padding:12px 20px;background:#111827;`,
    `color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">${escapeHtml(button.label)}</a></p>`,
    `<p style="margin:0 0 16px;font-size:14px;color:#6b7280;word-break:break-all">Or paste this link into your browser: ${url}</p>`,
    `<p style="margin:24px 0 0;font-size:13px;color:#9ca3af">${escapeHtml(footer)}</p>`,
    '</div></body></html>',
  ].join('');
}

export function passwordResetEmail({
  to,
  url,
  token,
}: {
  to: string;
  url: string;
  token: string;
}): EmailMessage {
  const intro = 'Someone asked to reset the password for your Virtual Bookshelf account.';
  const action = `Use this link to choose a new one. It works once, for the next ${hours(RESET_LINK_HOURS)}.`;
  const ignore = "If it wasn't you, ignore this email. Your password stays the same.";
  return {
    to,
    subject: 'Reset your Virtual Bookshelf password',
    text: [intro, '', action, url, '', ignore].join('\n'),
    html: renderHtml({
      paragraphs: [intro, action],
      button: { label: 'Choose a new password', url },
      footer: ignore,
    }),
    // One per link, so a retry inside Resend's 24 hours can't send it twice.
    idempotencyKey: `password-reset/${token}`,
  };
}

export function verificationEmail({
  to,
  url,
  token,
}: {
  to: string;
  url: string;
  token: string;
}): EmailMessage {
  const intro = 'Confirm this is your email address for Virtual Bookshelf.';
  const action = `The link works for ${hours(VERIFY_LINK_HOURS)}. You can keep using the site while you wait.`;
  const ignore = "If you didn't sign up, ignore this email and nothing will happen.";
  return {
    to,
    subject: 'Confirm your email for Virtual Bookshelf',
    text: [intro, '', action, url, '', ignore].join('\n'),
    html: renderHtml({
      paragraphs: [intro, action],
      button: { label: 'Confirm my email', url },
      footer: ignore,
    }),
    idempotencyKey: `verify-email/${token}`,
  };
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
  const greeting = username ? `Hi ${username},` : 'Hi,';
  const intro =
    'Welcome to Virtual Bookshelf. A shelf is the books, podcasts, music, videos and links you love, in one place you can share.';
  const nudge = `${WELCOME_CALL_TO_ACTION} Three is enough to see what your shelf will look like.`;
  const footer = 'This is the only welcome email we send. Reply if you have a question.';
  return {
    to,
    subject: 'Welcome to Virtual Bookshelf',
    text: [greeting, '', intro, '', nudge, dashboardUrl, '', footer].join('\n'),
    html: renderHtml({
      paragraphs: [greeting, intro, nudge],
      button: { label: WELCOME_CALL_TO_ACTION, url: dashboardUrl },
      footer,
    }),
    replyTo: 'hello@virtualbookshelf.app',
    // One per user, as a second guard behind users.welcome_sent_at.
    idempotencyKey: `welcome/${userId}`,
  };
}
