// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { hashPassword } from '@/lib/utils/password';
import {
  AUTH_TABLES,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  SESSION_MAX_AGE_SECONDS,
  authDatabaseUrl,
  buildAuthOptions,
  siteOrigin,
  signupSourceForPath,
  type AuthDeps,
} from './config';
import type { EmailMessage } from '@/lib/email/send';
import { WELCOME_CALL_TO_ACTION } from '@/lib/email/authEmails';
import { resolveDatabaseUrl } from '@/lib/db/client';

const ENV = {
  NEXT_PUBLIC_BASE_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'test-secret-that-is-long-enough-for-better-auth',
  GOOGLE_CLIENT_ID: 'google-client-id',
  GOOGLE_CLIENT_SECRET: 'google-client-secret',
};

type Row = Record<string, unknown>;

function createTestAuth(overrides: Partial<AuthDeps> = {}, env: Record<string, string> = ENV) {
  const sent: EmailMessage[] = [];
  const welcomed = new Set<string>();
  const db: Record<string, Row[]> = {
    [AUTH_TABLES.user]: [],
    [AUTH_TABLES.session]: [],
    [AUTH_TABLES.account]: [],
    [AUTH_TABLES.verification]: [],
  };
  const options = buildAuthOptions(memoryAdapter(db), env, {
    isUsernameTaken: async (username) =>
      db[AUTH_TABLES.user].some((row) => row.username === username),
    sendEmail: (message) => sent.push(message),
    // Same rule as claimWelcomeEmail in lib/db/queries.ts.
    claimWelcomeEmail: async (userId) => {
      if (welcomed.has(userId)) return false;
      welcomed.add(userId);
      return true;
    },
    ...overrides,
  });
  // The memory adapter has no gen_random_uuid(), so let Better Auth make ids.
  const auth = betterAuth({
    ...options,
    advanced: { database: { generateId: () => crypto.randomUUID() } },
  });
  return { auth, db, sent, welcomed };
}

/**
 * Create a user the way the Google callback does: no password, address
 * already verified. Runs the same database hooks as a real Google signup.
 */
async function createGoogleUser(auth: ReturnType<typeof createTestAuth>['auth']) {
  const ctx = await auth.$context;
  type Source = Parameters<typeof ctx.internalAdapter.createUser>[1];
  return ctx.internalAdapter.createUser(
    { email: 'google@example.com', name: '', emailVerified: true },
    { method: 'oauth', oauth: { providerId: 'google' } } as Source
  );
}

const subjects = (sent: EmailMessage[]) => sent.map((message) => message.subject);

/** The token in a reset link: <base>/reset-password/<token>?callbackURL=… */
function resetTokenFrom(message: EmailMessage): string {
  const match = message.text.match(/\/reset-password\/([^?\s]+)/);
  if (!match) throw new Error('No reset link in the email');
  return match[1];
}

describe('buildAuthOptions', () => {
  describe('Schema mapping', () => {
    it('uses the existing users table and the auth_* tables', () => {
      const options = buildAuthOptions(undefined, ENV);
      expect(options.user.modelName).toBe('users');
      expect(options.session.modelName).toBe('auth_sessions');
      expect(options.account.modelName).toBe('auth_accounts');
      expect(options.verification.modelName).toBe('auth_verifications');
    });

    it('maps Better Auth fields onto snake_case columns', () => {
      const options = buildAuthOptions(undefined, ENV);
      expect(options.user.fields).toEqual({
        name: 'display_name',
        emailVerified: 'email_verified',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      });
      expect(options.account.fields.userId).toBe('user_id');
      expect(options.account.fields.providerId).toBe('provider_id');
      expect(options.account.fields.accountId).toBe('account_id');
      expect(options.session.fields.expiresAt).toBe('expires_at');
    });

    it('lets Postgres generate UUID ids', () => {
      const options = buildAuthOptions(undefined, ENV);
      expect(options.advanced.database.generateId).toBe('uuid');
    });

    it('keeps signup source and attribution read-only for clients', () => {
      const { additionalFields } = buildAuthOptions(undefined, ENV).user;
      expect(additionalFields.signupSource).toMatchObject({ input: false, fieldName: 'signup_source' });
      expect(additionalFields.firstLandingPath).toMatchObject({
        input: false,
        fieldName: 'first_landing_path',
      });
    });
  });

  describe('Sign-in rules carried over from today', () => {
    it('keeps the 7-day session length', () => {
      expect(buildAuthOptions(undefined, ENV).session.expiresIn).toBe(
        SESSION_MAX_AGE_SECONDS
      );
      expect(SESSION_MAX_AGE_SECONDS).toBe(7 * 24 * 60 * 60);
    });

    it('keeps the password length limits', () => {
      const { emailAndPassword } = buildAuthOptions(undefined, ENV);
      expect(emailAndPassword.minPasswordLength).toBe(MIN_PASSWORD_LENGTH);
      expect(emailAndPassword.maxPasswordLength).toBe(MAX_PASSWORD_LENGTH);
    });

    it('trusts Google for linking to an existing account with the same email', () => {
      const { account } = buildAuthOptions(undefined, ENV);
      expect(account.accountLinking).toEqual({
        enabled: true,
        trustedProviders: ['google'],
      });
    });

    it('enables Google only when both credentials are set', () => {
      expect(buildAuthOptions(undefined, ENV).socialProviders?.google).toEqual({
        clientId: 'google-client-id',
        clientSecret: 'google-client-secret',
      });
      expect(
        buildAuthOptions(undefined, { ...ENV, GOOGLE_CLIENT_SECRET: undefined })
          .socialProviders
      ).toBeUndefined();
    });
  });

  describe('Passwords', () => {
    // Rows here use the real column names, so these tests also check the
    // field mapping end to end.
    it('stores new passwords as bcrypt hashes', async () => {
      const { auth, db } = createTestAuth();

      await auth.api.signUpEmail({
        body: { email: 'new@example.com', password: 'hunter22', name: 'New Person' },
      });

      const account = db[AUTH_TABLES.account][0];
      expect(account.provider_id).toBe('credential');
      expect(String(account.password)).toMatch(/^\$2[aby]\$/);
    });

    it('signs in with an existing bcrypt hash carried over from the old users table', async () => {
      const { auth, db } = createTestAuth();
      const userId = crypto.randomUUID();
      const now = new Date();
      db[AUTH_TABLES.user].push({
        id: userId,
        email: 'existing@example.com',
        display_name: null,
        email_verified: false,
        created_at: now,
        updated_at: now,
      });
      db[AUTH_TABLES.account].push({
        id: crypto.randomUUID(),
        user_id: userId,
        account_id: userId,
        provider_id: 'credential',
        password: await hashPassword('hunter22'),
        created_at: now,
        updated_at: now,
      });

      const result = await auth.api.signInEmail({
        body: { email: 'existing@example.com', password: 'hunter22' },
      });
      expect(result.user.id).toBe(userId);

      await expect(
        auth.api.signInEmail({
          body: { email: 'existing@example.com', password: 'wrong-password' },
        })
      ).rejects.toThrow();
    });

    it('rejects passwords shorter than the current minimum', async () => {
      const { auth } = createTestAuth();
      await expect(
        auth.api.signUpEmail({
          body: { email: 'short@example.com', password: '12345', name: 'Short' },
        })
      ).rejects.toThrow();
    });
  });

  describe('Usernames and signup details (#267)', () => {
    it('signs up with a chosen username, lowercased, and records the source', async () => {
      const { auth, db } = createTestAuth();
      await auth.api.signUpEmail({
        body: { email: 'reader@example.com', password: 'hunter22', name: '', username: 'Reader_1' },
      });
      const user = db[AUTH_TABLES.user][0];
      expect(user.username).toBe('reader_1');
      expect(user.signup_source).toBe('email');
    });

    it('rejects usernames the old rules rejected', async () => {
      const { auth } = createTestAuth();
      await expect(
        auth.api.signUpEmail({
          body: { email: 'dot@example.com', password: 'hunter22', name: '', username: 'has.dot' },
        })
      ).rejects.toThrow();
    });

    it('rejects a username that is already taken', async () => {
      const { auth } = createTestAuth();
      await auth.api.signUpEmail({
        body: { email: 'a@example.com', password: 'hunter22', name: '', username: 'taken' },
      });
      await expect(
        auth.api.signUpEmail({
          body: { email: 'b@example.com', password: 'hunter22', name: '', username: 'taken' },
        })
      ).rejects.toThrow();
    });

    it('makes a username from the email when none is given', async () => {
      const { auth, db } = createTestAuth();
      await auth.api.signUpEmail({
        body: { email: 'Jane.Doe@example.com', password: 'hunter22', name: '' },
      });
      expect(db[AUTH_TABLES.user][0].username).toBe('janedoe');
    });

    it('signs in by username with an existing password', async () => {
      const { auth } = createTestAuth();
      await auth.api.signUpEmail({
        body: { email: 'login@example.com', password: 'hunter22', name: '', username: 'loginuser' },
      });
      const result = await auth.api.signInUsername({
        body: { username: 'LoginUser', password: 'hunter22' },
      });
      expect(result?.user.email).toBe('login@example.com');
    });

    it('stores signup attribution from the vb_attribution cookie', async () => {
      const { auth, db } = createTestAuth();
      const cookie = encodeURIComponent(
        JSON.stringify({ r: 'https://chatgpt.com/c/123', us: 'newsletter', l: '/import' })
      );
      await auth.api.signUpEmail({
        body: { email: 'utm@example.com', password: 'hunter22', name: '', username: 'utmuser' },
        headers: new Headers({ cookie: `other=1; vb_attribution=${cookie}` }),
      });
      const user = db[AUTH_TABLES.user][0];
      expect(user.first_referrer).toBe('https://chatgpt.com/c/123');
      expect(user.utm_source).toBe('newsletter');
      expect(user.first_landing_path).toBe('/import');
    });

    it('labels callback signups as Google and form signups as email', () => {
      expect(signupSourceForPath('/sign-up/email')).toBe('email');
      expect(signupSourceForPath('/callback/:id')).toBe('google');
      expect(signupSourceForPath(undefined)).toBe('google');
    });
  });

  describe('Account emails (#268)', () => {
    const signUp = (auth: ReturnType<typeof createTestAuth>['auth'], email = 'reader@example.com') =>
      auth.api.signUpEmail({
        body: { email, password: 'hunter22', name: '', username: email.split('@')[0] },
      });

    describe('Password reset', () => {
      it('emails a reset link, and the link sets a new password', async () => {
        const { auth, sent } = createTestAuth();
        await signUp(auth);
        sent.length = 0;

        await auth.api.requestPasswordReset({
          body: { email: 'reader@example.com', redirectTo: '/reset-password' },
        });

        expect(subjects(sent)).toEqual(['Reset your Virtual Bookshelf password']);
        expect(sent[0].to).toBe('reader@example.com');
        expect(sent[0].text).toContain('http://localhost:3000/api/auth/reset-password/');
        expect(sent[0].text).toContain('callbackURL=%2Freset-password');

        await auth.api.resetPassword({
          body: { newPassword: 'a-new-password', token: resetTokenFrom(sent[0]) },
        });

        const result = await auth.api.signInEmail({
          body: { email: 'reader@example.com', password: 'a-new-password' },
        });
        expect(result.user.email).toBe('reader@example.com');
        await expect(
          auth.api.signInEmail({ body: { email: 'reader@example.com', password: 'hunter22' } })
        ).rejects.toThrow();
      });

      it('works only once', async () => {
        const { auth, sent } = createTestAuth();
        await signUp(auth);
        await auth.api.requestPasswordReset({ body: { email: 'reader@example.com' } });
        const token = resetTokenFrom(sent[sent.length - 1]);

        await auth.api.resetPassword({ body: { newPassword: 'first-new-one', token } });
        await expect(
          auth.api.resetPassword({ body: { newPassword: 'second-new-one', token } })
        ).rejects.toThrow();
      });

      it('signs the account out everywhere else', async () => {
        const { auth, db, sent } = createTestAuth();
        await signUp(auth);
        expect(db[AUTH_TABLES.session]).toHaveLength(1);

        await auth.api.requestPasswordReset({ body: { email: 'reader@example.com' } });
        await auth.api.resetPassword({
          body: { newPassword: 'a-new-password', token: resetTokenFrom(sent[sent.length - 1]) },
        });

        expect(db[AUTH_TABLES.session]).toHaveLength(0);
      });

      it('disconnects AI assistants connected to the account', async () => {
        const revoked: string[] = [];
        const { auth, db, sent } = createTestAuth({
          revokeConnectorAccess: async (userId) => revoked.push(userId),
        });
        await signUp(auth);
        await auth.api.requestPasswordReset({ body: { email: 'reader@example.com' } });
        expect(revoked).toEqual([]);

        await auth.api.resetPassword({
          body: { newPassword: 'a-new-password', token: resetTokenFrom(sent[sent.length - 1]) },
        });

        expect(revoked).toEqual([db[AUTH_TABLES.user][0].id]);
      });

      it('still resets the password when disconnecting assistants fails', async () => {
        const { auth, sent } = createTestAuth({
          revokeConnectorAccess: async () => {
            throw new Error('db down');
          },
        });
        await signUp(auth);
        await auth.api.requestPasswordReset({ body: { email: 'reader@example.com' } });

        await expect(
          auth.api.resetPassword({
            body: { newPassword: 'a-new-password', token: resetTokenFrom(sent[sent.length - 1]) },
          })
        ).resolves.toEqual({ status: true });
      });

      it('answers the same for an unknown address and sends nothing', async () => {
        const { auth, sent } = createTestAuth();
        await signUp(auth);
        const known = await auth.api.requestPasswordReset({ body: { email: 'reader@example.com' } });
        sent.length = 0;

        const unknown = await auth.api.requestPasswordReset({ body: { email: 'nobody@example.com' } });

        expect(unknown).toEqual(known);
        expect(sent).toHaveLength(0);
      });

      it('gives a Google-only account a password', async () => {
        const { auth, db, sent } = createTestAuth();
        await createGoogleUser(auth);
        expect(db[AUTH_TABLES.account]).toHaveLength(0);

        await auth.api.requestPasswordReset({ body: { email: 'google@example.com' } });
        await auth.api.resetPassword({
          body: { newPassword: 'now-has-one', token: resetTokenFrom(sent[sent.length - 1]) },
        });

        expect(db[AUTH_TABLES.account][0].provider_id).toBe('credential');
      });
    });

    describe('Email verification', () => {
      it('sends a confirm link on email signup, and the link marks the address verified', async () => {
        const { auth, db, sent } = createTestAuth();
        await auth.api.signUpEmail({
          body: {
            email: 'reader@example.com',
            password: 'hunter22',
            name: '',
            username: 'reader',
            callbackURL: '/dashboard',
          },
        });

        const confirm = sent.find((message) => message.subject.startsWith('Confirm your email'));
        expect(confirm?.to).toBe('reader@example.com');
        expect(confirm?.text).toContain('callbackURL=%2Fdashboard');
        expect(db[AUTH_TABLES.user][0].email_verified).toBe(false);

        const token = new URL(confirm!.text.match(/https?:\/\/\S+verify-email\S+/)![0]).searchParams.get(
          'token'
        );
        await auth.api.verifyEmail({ query: { token: token! } });

        expect(db[AUTH_TABLES.user][0].email_verified).toBe(true);
      });

      it('still lets an unverified account sign in', async () => {
        const { auth } = createTestAuth();
        await signUp(auth);
        const result = await auth.api.signInEmail({
          body: { email: 'reader@example.com', password: 'hunter22' },
        });
        expect(result.user.emailVerified).toBe(false);
      });

      it('sends no confirm link to an address Google already verified', async () => {
        const { auth, sent } = createTestAuth();
        await createGoogleUser(auth);
        expect(subjects(sent)).toEqual(['Welcome to Virtual Bookshelf']);
      });
    });

    describe('Welcome email', () => {
      it('welcomes a new email signup once, with one call to action', async () => {
        const { auth, sent } = createTestAuth();
        await signUp(auth);

        const welcome = sent.filter((message) => message.subject === 'Welcome to Virtual Bookshelf');
        expect(welcome).toHaveLength(1);
        expect(welcome[0].to).toBe('reader@example.com');
        expect(welcome[0].text).toContain(WELCOME_CALL_TO_ACTION);
        expect(welcome[0].text).toContain('http://localhost:3000/dashboard');
      });

      it('welcomes users created through the Google path too', async () => {
        const { auth, sent } = createTestAuth();
        await createGoogleUser(auth);
        expect(sent[0].to).toBe('google@example.com');
      });

      it('sends nothing when the welcome was already claimed', async () => {
        const { auth, sent } = createTestAuth({ claimWelcomeEmail: async () => false });
        await signUp(auth);
        expect(subjects(sent)).not.toContain('Welcome to Virtual Bookshelf');
      });

      it('never welcomes existing users when they sign in', async () => {
        const { auth, sent } = createTestAuth();
        await signUp(auth);
        sent.length = 0;
        await auth.api.signInEmail({ body: { email: 'reader@example.com', password: 'hunter22' } });
        expect(sent).toHaveLength(0);
      });

      it('still creates the account when the welcome email fails', async () => {
        const { auth, db } = createTestAuth({
          claimWelcomeEmail: async () => {
            throw new Error('database down');
          },
        });
        await signUp(auth);
        expect(db[AUTH_TABLES.user]).toHaveLength(1);
      });
    });

    describe('Signup notification to the owner', () => {
      const NOTIFY_ENV = { ...ENV, SIGNUP_NOTIFY_EMAIL: 'owner@example.com' };
      const notifications = (sent: EmailMessage[]) =>
        sent.filter((message) => message.to === 'owner@example.com');

      it('emails SIGNUP_NOTIFY_EMAIL once for each email signup', async () => {
        const { auth, db, sent } = createTestAuth({}, NOTIFY_ENV);
        await signUp(auth);

        const [note, ...rest] = notifications(sent);
        expect(rest).toHaveLength(0);
        expect(note.subject).toBe('New signup: reader');
        expect(note.text).toContain('Email: reader@example.com');
        expect(note.text).toContain('Signed up with: email');
        expect(note.text).toContain('http://localhost:3000/admin');
        expect(note.idempotencyKey).toBe(`signup-notify/${db[AUTH_TABLES.user][0].id}`);
      });

      it('emails it for Google signups too', async () => {
        const { auth, sent } = createTestAuth({}, NOTIFY_ENV);
        await createGoogleUser(auth);
        expect(notifications(sent)[0].text).toContain('Email: google@example.com');
      });

      it('sends it even when the welcome email was already claimed', async () => {
        const { auth, sent } = createTestAuth({ claimWelcomeEmail: async () => false }, NOTIFY_ENV);
        await signUp(auth);
        expect(notifications(sent)).toHaveLength(1);
      });

      it('sends nothing on sign-in', async () => {
        const { auth, sent } = createTestAuth({}, NOTIFY_ENV);
        await signUp(auth);
        sent.length = 0;
        await auth.api.signInEmail({ body: { email: 'reader@example.com', password: 'hunter22' } });
        expect(sent).toHaveLength(0);
      });

      it('sends nothing when SIGNUP_NOTIFY_EMAIL is not set', async () => {
        const { auth, sent } = createTestAuth();
        await signUp(auth);
        expect(sent.every((message) => message.to === 'reader@example.com')).toBe(true);
      });

      it('still creates the account when queuing the notification fails', async () => {
        const { auth, db } = createTestAuth(
          {
            sendEmail: () => {
              throw new Error('queue down');
            },
          },
          NOTIFY_ENV
        );
        await signUp(auth);
        expect(db[AUTH_TABLES.user]).toHaveLength(1);
      });
    });

    it('links to the site, not the auth API, and falls back to NEXT_PUBLIC_BASE_URL', () => {
      expect(siteOrigin('https://preview-abc.vercel.app/api/auth', ENV)).toBe('https://preview-abc.vercel.app');
      expect(siteOrigin(undefined, ENV)).toBe('http://localhost:3000');
      expect(siteOrigin('not a url', {})).toBe('https://virtualbookshelf.app');
    });
  });

  describe('Vercel previews', () => {
    it('reads the base URL from the request and trusts the preview URLs', () => {
      const options = buildAuthOptions(undefined, {
        ...ENV,
        VERCEL_ENV: 'preview',
        VERCEL_URL: 'vb-abc123.vercel.app',
        VERCEL_BRANCH_URL: 'vb-git-branch.vercel.app',
      });
      expect(options.baseURL).toBeUndefined();
      expect(options.trustedOrigins).toEqual([
        'https://vb-abc123.vercel.app',
        'https://vb-git-branch.vercel.app',
      ]);
    });

    it('uses NEXT_PUBLIC_BASE_URL in production', () => {
      const options = buildAuthOptions(undefined, { ...ENV, VERCEL_ENV: 'production' });
      expect(options.baseURL).toBe('http://localhost:3000');
      expect(options.trustedOrigins).toEqual([]);
    });
  });
});

// Issue #345: on previews, auth read DATABASE_URL (production) while every
// other query used BOOKSHELF_DATABASE_URL (dev), so preview sign-ups landed in
// production and shelf creation failed its foreign key in dev.
describe('authDatabaseUrl', () => {
  const PROD = 'postgresql://user:pw@ep-prod-pooler.example.neon.tech/neondb';
  const DEV = 'postgresql://user:pw@ep-dev-pooler.example.neon.tech/neondb';
  const env = (overrides: Record<string, string | undefined>) =>
    ({ NODE_ENV: 'test', ...overrides }) as NodeJS.ProcessEnv;

  it.each([
    ['a preview', env({ VERCEL_ENV: 'preview', DATABASE_URL: PROD, BOOKSHELF_DATABASE_URL: DEV })],
    ['production', env({ VERCEL_ENV: 'production', DATABASE_URL: PROD, BOOKSHELF_DATABASE_URL: DEV })],
    ['local development', env({ DATABASE_URL: DEV })],
  ])('uses the same database as the rest of the app on %s', (_name, e) => {
    expect(authDatabaseUrl(e)).toBe(resolveDatabaseUrl(e));
  });

  it('uses the dev branch on a preview, never the production DATABASE_URL', () => {
    expect(
      authDatabaseUrl(env({ VERCEL_ENV: 'preview', DATABASE_URL: PROD, BOOKSHELF_DATABASE_URL: DEV }))
    ).toBe(DEV);
  });

  it('refuses a preview with no BOOKSHELF_DATABASE_URL instead of falling back to production', () => {
    expect(() => authDatabaseUrl(env({ VERCEL_ENV: 'preview', DATABASE_URL: PROD }))).toThrow(
      /BOOKSHELF_DATABASE_URL is not set/
    );
  });

  it('refuses a preview whose BOOKSHELF_DATABASE_URL is the production database', () => {
    const prodEndpoint = 'postgresql://user:pw@ep-broad-resonance-ahfg834z-pooler.example.neon.tech/neondb';
    expect(() =>
      authDatabaseUrl(env({ VERCEL_ENV: 'preview', DATABASE_URL: PROD, BOOKSHELF_DATABASE_URL: prodEndpoint }))
    ).toThrow(/production database/);
  });

  it('fails clearly when no database is configured', () => {
    expect(() => authDatabaseUrl(env({}))).toThrow(/DATABASE_URL environment variable is not set/);
  });
});
