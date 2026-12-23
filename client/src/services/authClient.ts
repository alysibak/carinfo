import { createAuthClient } from 'better-auth/react';
import { emailOTPClient, lastLoginMethodClient } from 'better-auth/client/plugins';
import { msg, t } from '../i18n';

/**
 * Better Auth's browser client. The session is an httpOnly cookie on the
 * site's own origin; this client only calls /api/auth (the server's basePath)
 * and keeps the session in a shared store, so every useSession() sees one
 * request's answer. Its plugins sign in with a code by email and read the
 * cookie that says how someone last signed in.
 */
export const authClient = createAuthClient({
  basePath: '/api/auth',
  plugins: [emailOTPClient(), lastLoginMethodClient()],
});

export type AuthSession = typeof authClient.$Infer.Session;

interface AuthError {
  status?: number;
  code?: string;
  message?: string;
}

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: msg('Wrong email or password.'),
  INVALID_PASSWORD: msg('That password is not right.'),
  INVALID_EMAIL: msg('Enter a valid email address.'),
  PASSWORD_TOO_SHORT: msg('Use at least 8 characters for the password.'),
  PASSWORD_TOO_LONG: msg('Use at most 128 characters for the password.'),
  USER_ALREADY_EXISTS: msg('An account with that email already exists. Sign in instead.'),
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: msg(
    'An account with that email already exists. Sign in instead.',
  ),
  INVALID_TOKEN: msg('This link has expired or was already used. Ask for a new one.'),
  TOKEN_EXPIRED: msg('This link has expired. Ask for a new one.'),
  SESSION_EXPIRED: msg('For your security, sign in again first.'),
  SESSION_NOT_FRESH: msg('For your security, sign in again first.'),
  CREDENTIAL_ACCOUNT_NOT_FOUND: msg(
    'This account has no password. It signs in with Google, Apple, Microsoft or a code by email.',
  ),
  INVALID_OTP: msg('That code is not right. Check the email, or ask for a new code.'),
  OTP_EXPIRED: msg('That code has expired. Ask for a new one.'),
  TOO_MANY_ATTEMPTS: msg('Too many tries with that code. Ask for a new one.'),
  // The server's own, on deleting an account Stripe may still charge (auth/auth.ts).
  CANCEL_PRO_FIRST: msg('Cancel Pro under Manage billing before deleting your account.'),
  PRO_PAYMENT_OPEN: msg(
    'A payment for Pro is still open. Choose Upgrade to Pro to cancel it, then delete your account.',
  ),
};

/** Better Auth's error, as a sentence for the person at the form. */
export function authErrorMessage(
  error: AuthError | null | undefined,
  fallback = t('Something went wrong. Try again.'),
): string {
  if (!error) return fallback;
  if (error.code && MESSAGES[error.code]) return t(MESSAGES[error.code]);
  if (error.status === 429) return t('Too many tries. Wait a minute, then try again.');
  if (!error.status) return t('Could not reach CarInfo. Check your connection and try again.');
  // Errors the server writes for people, such as the Pro check on delete.
  if (error.status === 400 && error.message) return error.message;
  return fallback;
}

/**
 * Where to go after signing in: a path on this site, never another site
 * (`//evil.example` and `/\evil.example` are other sites to a browser).
 */
export function safeNext(raw: string | null | undefined, fallback = '/account'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return fallback;
  }
  return raw;
}
