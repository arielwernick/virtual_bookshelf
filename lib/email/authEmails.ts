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
 * - Short. One job per email. The welcome has one button: the first shelf.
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
export const WELCOME_CALL_TO_ACTION = 'Create my first shelf';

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

/** A short list where each item starts with a bold lead-in. */
interface EmailList {
  list: { lead: string; text: string }[];
}

/** A paragraph, or a list. */
type EmailBlock = string | EmailList;

/**
 * An optional headline, blocks before the button, the button, paragraphs
 * after it, and a signature. Text and HTML are built from the same pieces.
 * The preheader is the preview line inboxes show after the subject; it is
 * hidden in the body.
 */
interface EmailBody {
  preheader?: string;
  heading?: string;
  before: EmailBlock[];
  button: { label: string; url: string };
  after: string[];
  signature?: string[];
}

/**
 * The site's own colours: the Tailwind gray it uses everywhere, measured on
 * virtualbookshelf.app (Virtual Bookshelf brand kit, "Email" section). Ink is
 * gray-900, the one button is gray-900 and inverts to white in dark mode,
 * like the site. Dark colours apply where the inbox supports
 * prefers-color-scheme (Apple Mail, iOS Mail, Outlook for Mac). Gmail and
 * Outlook.com invert the light ones themselves.
 */
export const EMAIL_COLORS = {
  light: {
    page: '#f9fafb', // gray-50
    card: '#ffffff',
    border: '#e5e7eb', // gray-200
    text: '#101828', // gray-900
    muted: '#4a5565', // gray-600
    faint: '#6a7282', // gray-500
    button: '#101828',
    buttonText: '#ffffff',
  },
  dark: {
    page: '#030712', // gray-950
    card: '#101828', // gray-900
    border: '#1e2939', // gray-800
    text: '#f3f4f6', // gray-100
    muted: '#d1d5dc', // gray-300
    faint: '#99a1af', // gray-400
    button: '#ffffff',
    buttonText: '#101828',
  },
} as const;

/**
 * The shelf plank every shelf on the site stands on (ShelfGrid: warm-brown,
 * muted-gold, warm-brown). Amber means "the shelf" in the brand kit, so the
 * email uses it once, as the plank under the card, and never for text. The
 * solid colour is the fallback where gradients don't render (Outlook).
 */
export const EMAIL_PLANK = { base: '#8b5f47', highlight: '#d4921a' } as const;

/**
 * The bookshelf mark on a white tile (public/email-logo.png), so it reads on
 * light and dark grounds alike. Inboxes need an absolute URL; it has empty
 * alt text because the wordmark beside it carries the name when images are
 * off.
 */
export const EMAIL_LOGO_URL = 'https://virtualbookshelf.app/email-logo.png';

/** The site's one family. */
const FONT = 'Arial,Helvetica,sans-serif';
/** radius-lg in the brand kit: buttons and cards. */
const RADIUS = '7px';

function blockText(block: EmailBlock): string {
  if (typeof block === 'string') return block;
  return block.list.map(({ lead, text }) => `- ${lead} ${text}`).join('\n');
}

function renderText({ heading, before, button, after, signature }: EmailBody): string {
  return [
    ...(heading ? [heading] : []),
    ...before.map(blockText),
    `${button.label}:\n${button.url}`,
    ...after,
    ...(signature ? [signature.join('\n')] : []),
  ].join('\n\n');
}

/**
 * Tables and inline styles, so Outlook for Windows lays it out too. The one
 * <style> block only adds the dark colours; without it the email is complete.
 */
function renderHtml({ preheader, heading, before, button, after, signature }: EmailBody): string {
  const light = EMAIL_COLORS.light;
  const dark = EMAIL_COLORS.dark;
  const paragraph = (text: string, className: string, style: string) =>
    `<p class="${className}" style="margin:0 0 16px;line-height:1.6;${style}">${escapeHtml(text)}</p>`;
  // A table rather than <ul>, so the bullets line up in Outlook too.
  const list = ({ list: items }: EmailList) =>
    [
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px">',
      ...items.map(
        ({ lead, text }) =>
          `<tr><td class="vb-text" valign="top" style="padding:0 10px 12px 0;line-height:1.6;color:${light.text}">&#8226;</td>` +
          `<td class="vb-text" style="padding:0 0 12px;line-height:1.6;color:${light.text}">` +
          `<strong>${escapeHtml(lead)}</strong> ${escapeHtml(text)}</td></tr>`
      ),
      '</table>',
    ].join('');
  const url = escapeHtml(button.url);
  const darkStyles = [
    '@media (prefers-color-scheme: dark){',
    `.vb-page{background:${dark.page}!important}`,
    `.vb-card{background:${dark.card}!important;border-color:${dark.border}!important}`,
    `.vb-text{color:${dark.text}!important}`,
    `.vb-muted{color:${dark.muted}!important}`,
    `.vb-faint{color:${dark.faint}!important}`,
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
    // The site nav: the bookshelf mark beside "Virtual Bookshelf" in bold ink.
    `<tr><td style="padding:0 4px 16px;font-family:${FONT}">`,
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>',
    `<td style="padding-right:8px;vertical-align:middle"><img src="${EMAIL_LOGO_URL}" width="28" height="28" alt="" style="display:block;border:0;border-radius:6px"></td>`,
    `<td class="vb-text" style="vertical-align:middle;font-family:${FONT};font-size:16px;font-weight:bold;color:${light.text}">Virtual Bookshelf</td>`,
    '</tr></table>',
    '</td></tr>',
    // The card sits on the plank: square bottom corners, the plank rounds them.
    `<tr><td class="vb-card" style="padding:28px;background:${light.card};border:1px solid ${light.border};border-bottom:0;border-radius:${RADIUS} ${RADIUS} 0 0;`,
    `box-shadow:0 1px 3px 0 rgba(0,0,0,0.1);font-family:${FONT};font-size:16px;color:${light.text}">`,
    heading
      ? `<h1 class="vb-text" style="margin:0 0 20px;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:bold;color:${light.text}">${escapeHtml(heading)}</h1>`
      : '',
    ...before.map((block) =>
      typeof block === 'string' ? paragraph(block, 'vb-text', `color:${light.text}`) : list(block)
    ),
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0"><tr>',
    `<td class="vb-button" style="border-radius:${RADIUS};background:${light.button}">`,
    `<a href="${url}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:bold;`,
    `color:${light.buttonText};text-decoration:none;border-radius:${RADIUS}">${escapeHtml(button.label)}</a>`,
    '</td></tr></table>',
    ...after.map((text) => paragraph(text, 'vb-muted', `font-size:15px;color:${light.muted}`)),
    ...(signature
      ? [paragraph(signature.join('\n'), 'vb-text', `margin:24px 0 0;white-space:pre-line;color:${light.text}`)]
      : []),
    '</td></tr>',
    `<tr><td class="vb-plank" height="7" style="height:7px;line-height:7px;font-size:0;background:${EMAIL_PLANK.base};` +
      `background-image:linear-gradient(90deg,${EMAIL_PLANK.base},${EMAIL_PLANK.highlight},${EMAIL_PLANK.base});border-radius:0 0 ${RADIUS} ${RADIUS}">&nbsp;</td></tr>`,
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

/**
 * Tells the owner someone signed up. Goes to SIGNUP_NOTIFY_EMAIL (see
 * lib/auth/config.ts), never to the new user. Plain text: it's a note, not a
 * designed email.
 */
export function signupNotificationEmail({
  to,
  user,
  adminUrl,
}: {
  to: string;
  user: {
    id: string;
    email: string;
    username?: string | null;
    signupSource?: string | null;
    firstReferrer?: string | null;
    utmSource?: string | null;
    utmMedium?: string | null;
    utmCampaign?: string | null;
    firstLandingPath?: string | null;
  };
  adminUrl: string;
}): EmailMessage {
  const rows: [string, string | null | undefined][] = [
    ['Username', user.username],
    ['Email', user.email],
    ['Signed up with', user.signupSource],
    ['Referrer', user.firstReferrer],
    ['Landing page', user.firstLandingPath],
    ['UTM source', user.utmSource],
    ['UTM medium', user.utmMedium],
    ['UTM campaign', user.utmCampaign],
  ];
  const details = rows
    .filter(([, value]) => Boolean(value))
    .map(([label, value]) => `${label}: ${value}`);

  return {
    to,
    subject: `New signup: ${user.username || user.email}`,
    text: [...details, '', `All signups: ${adminUrl}`].join('\n'),
    // One per user, so a retried hook can't send it twice.
    idempotencyKey: `signup-notify/${user.id}`,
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
  return build(
    {
      to,
      subject: 'Welcome to Virtual Bookshelf',
      replyTo: REPLY_TO,
      // One per user, as a second guard behind users.welcome_sent_at.
      idempotencyKey: `welcome/${userId}`,
    },
    {
      preheader: 'A shelf for the things you love, learn from and recommend.',
      // The coffee table idea is from the "Why I built it" blog draft.
      heading: 'Welcome to Virtual Bookshelf',
      before: [
        greeting(username),
        "Visit someone's home and sooner or later you end up staring at their bookshelf, or the coffee table. What's sitting out tells you who they are. A shelf here does the same thing online.",
        'What you put on it is up to you:',
        {
          list: [
            {
              lead: 'Show a little personality.',
              text: 'Embed the books, albums and podcasts you love on your own site, with a line on why each one made the cut.',
            },
            {
              lead: 'Make a list of links worth clicking.',
              text: 'Every link becomes a card with its cover or preview, not another plain URL.',
            },
            {
              lead: 'Share what taught you something.',
              text: 'Gather the tutorials and talks you keep recommending on one page.',
            },
          ],
        },
      ],
      button: { label: WELCOME_CALL_TO_ACTION, url: dashboardUrl },
      after: [
        "Start small. A few things are enough to see it come together, and you can share or embed it whenever you're ready.",
        "If you make one, I'd love to see it. Just reply.",
      ],
      // Signed by Ariel, in the voice of the blog (owner's call, Dec 2, 2026;
      // this replaces the earlier same-day choice to sign as the site).
      signature: ['— Ariel', 'Virtual Bookshelf'],
    }
  );
}
