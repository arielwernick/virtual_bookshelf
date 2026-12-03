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

/**
 * The one call to action in the welcome email. Signing up doesn't create a
 * shelf, so the welcome asks for the first one (the dashboard's empty state
 * says the same: "Create your first shelf").
 */
export const WELCOME_CALL_TO_ACTION = 'Start with one shelf.';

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
 * signature. Text and HTML are built from the same pieces. The preheader is
 * the preview line inboxes show after the subject; it is hidden in the body.
 */
interface EmailBody {
  preheader?: string;
  before: string[];
  button: { label: string; url: string };
  after: string[];
  signature?: string[];
}

/**
 * The site's warm palette (app/globals.css), light and dark. Dark colours
 * apply where the inbox supports prefers-color-scheme (Apple Mail, iOS Mail,
 * Outlook for Mac). Gmail and Outlook.com invert the light ones themselves,
 * so the light set has to read well inverted too: no images, no dark text
 * baked onto a coloured background except the button.
 */
export const EMAIL_COLORS = {
  light: {
    page: '#f9f7f4',
    card: '#fefcf8',
    border: '#e6d6c4',
    text: '#3d2518',
    muted: '#6b4e3d',
    faint: '#8b7565',
    brand: '#8b5f47',
    button: '#8b5f47',
    buttonText: '#ffffff',
  },
  dark: {
    page: '#1a120d',
    card: '#261b14',
    border: '#4a3427',
    text: '#f3ebe2',
    muted: '#d8c6b4',
    faint: '#a8927f',
    brand: '#e6d6c4',
    button: '#e6d6c4',
    buttonText: '#3d2518',
  },
} as const;

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function renderText({ before, button, after, signature }: EmailBody): string {
  return [
    ...before,
    `${button.label}:\n${button.url}`,
    ...after,
    ...(signature ? [signature.join('\n')] : []),
  ].join('\n\n');
}

/**
 * Tables and inline styles, so Outlook for Windows lays it out too. The one
 * <style> block only adds the dark colours; without it the email is complete.
 */
function renderHtml({ preheader, before, button, after, signature }: EmailBody): string {
  const light = EMAIL_COLORS.light;
  const dark = EMAIL_COLORS.dark;
  const paragraph = (text: string, className: string, style: string) =>
    `<p class="${className}" style="margin:0 0 16px;line-height:1.6;${style}">${escapeHtml(text)}</p>`;
  const url = escapeHtml(button.url);
  const darkStyles = [
    '@media (prefers-color-scheme: dark){',
    `.vb-page{background:${dark.page}!important}`,
    `.vb-card{background:${dark.card}!important;border-color:${dark.border}!important}`,
    `.vb-text{color:${dark.text}!important}`,
    `.vb-muted{color:${dark.muted}!important}`,
    `.vb-faint{color:${dark.faint}!important}`,
    `.vb-brand{color:${dark.brand}!important}`,
    `.vb-button{background:${dark.button}!important}`,
    `.vb-button a{color:${dark.buttonText}!important}`,
    '}',
  ].join('');
  return [
    '<!doctype html><html lang="en"><head>',
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">',
    `<style>:root{color-scheme:light dark}${darkStyles}</style>`,
    '</head>',
    `<body class="vb-page" style="margin:0;padding:0;background:${light.page}">`,
    preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(preheader)}</div>`
      : '',
    `<table role="presentation" class="vb-page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${light.page}">`,
    '<tr><td align="center" style="padding:32px 16px">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">',
    // Wordmark: text, not an image, so it shows with images off and in dark mode.
    `<tr><td style="padding:0 4px 16px;font-family:${FONT}">`,
    `<span class="vb-brand" style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:${light.brand}">Virtual Bookshelf</span>`,
    '</td></tr>',
    `<tr><td class="vb-card" style="padding:32px;background:${light.card};border:1px solid ${light.border};border-radius:12px;`,
    `font-family:${FONT};font-size:16px;color:${light.text}">`,
    ...before.map((text) => paragraph(text, 'vb-text', `color:${light.text}`)),
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr>',
    `<td class="vb-button" style="border-radius:8px;background:${light.button}">`,
    `<a href="${url}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:16px;font-weight:600;`,
    `color:${light.buttonText};text-decoration:none;border-radius:8px">${escapeHtml(button.label)}</a>`,
    '</td></tr></table>',
    ...after.map((text) => paragraph(text, 'vb-muted', `font-size:15px;color:${light.muted}`)),
    ...(signature
      ? [paragraph(signature.join('\n'), 'vb-text', `margin:24px 0 0;white-space:pre-line;color:${light.text}`)]
      : []),
    '</td></tr>',
    `<tr><td class="vb-faint" style="padding:16px 4px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${light.faint};word-break:break-all">`,
    `Button not working? Paste this link into your browser: ${url}`,
    '</td></tr>',
    '</table></td></tr></table></body></html>',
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
      subject: 'Welcome to Virtual Bookshelf',
      replyTo: REPLY_TO,
      // One per user, as a second guard behind users.welcome_sent_at.
      idempotencyKey: `welcome/${userId}`,
    },
    {
      preheader: 'A home for the books, podcasts and music you would recommend to a friend.',
      before: [
        greeting(username),
        'Welcome to Virtual Bookshelf. This is your place for the books, podcasts, albums and videos you would recommend to a friend.',
        `${WELCOME_CALL_TO_ACTION} Give it a name, add a few favourites, and you will see how it comes together.`,
      ],
      button: { label: 'Create my first shelf', url: dashboardUrl },
      after: [
        'When you like how it looks, share the link or embed it on your own site.',
        'Questions or ideas? Reply to this email.',
      ],
      // Signed as the site, not a person (decided Dec 2, 2026).
      signature: ['Virtual Bookshelf'],
    }
  );
}
