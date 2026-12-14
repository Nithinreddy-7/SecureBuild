import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import { getUserById, type StoredUser } from './store';

const DEFAULT_INSECURE_SECRET = 'securebuild-super-secret-key-entropy-9941a87b';
export const TOKEN_EXPIRY_SECONDS = 86400 * 7;
export const ALLOWED_ROLES = new Set(['owner', 'admin', 'security_engineer', 'developer', 'viewer']);

const authAttempts = new Map<string, number[]>();

export function getSecretKey(): string {
  const configured = (process.env.SECRET_KEY || '').trim();
  if (configured && configured.length >= 32 && configured !== DEFAULT_INSECURE_SECRET) {
    return configured;
  }
  if (process.env.ENV === 'production') {
    throw new Error(
      'FATAL SECURITY ERROR: Set a strong SECRET_KEY (>= 32 chars) in environment variables when ENV=production.'
    );
  }
  if (!(globalThis as any).__sbWarnedDefaultSecret) {
    console.warn(
      'SECURITY WARNING: Using default SECRET_KEY in Next.js API handler. Configure SECRET_KEY (>= 32 chars) in Vercel Environment Variables.'
    );
    (globalThis as any).__sbWarnedDefaultSecret = true;
  }
  return configured || DEFAULT_INSECURE_SECRET;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

export function enforceAuthRateLimit(clientIp: string): { ok: true } | { ok: false; message: string } {
  const limit = Number.parseInt(process.env.AUTH_RATE_LIMIT_PER_MIN || '60', 10) || 60;
  const now = Date.now();
  const cutoff = now - 60_000;
  if (authAttempts.size > 10_000) {
    authAttempts.clear();
  }
  const bucket = (authAttempts.get(clientIp) || []).filter((ts) => ts >= cutoff);
  if (bucket.length >= limit) {
    return { ok: false, message: 'Too many authentication attempts. Please try again later.' };
  }
  bucket.push(now);
  authAttempts.set(clientIp, bucket);
  return { ok: true };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const iterations = 100_000;
  const key = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  return `pbkdf2_sha256$${iterations}$${salt.toString('hex')}$${key.toString('hex')}`;
}

export function verifyPassword(password: string, hashed: string): boolean {
  try {
    const parts = hashed.split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
    const iterations = Number.parseInt(parts[1], 10);
    if (!Number.isFinite(iterations) || iterations <= 0) return false;
    const salt = Buffer.from(parts[2], 'hex');
    const expectedKey = Buffer.from(parts[3], 'hex');
    const actualKey = crypto.pbkdf2Sync(password, salt, iterations, expectedKey.length, 'sha256');
    return expectedKey.length === actualKey.length && crypto.timingSafeEqual(actualKey, expectedKey);
  } catch {
    return false;
  }
}

function b64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64UrlDecode(input: string): string {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function createAccessToken(payload: Record<string, any>, expiresInSeconds = TOKEN_EXPIRY_SECONDS): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = b64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: nowSec,
      exp: nowSec + expiresInSeconds,
    })
  );
  const signingInput = `${header}.${body}`;
  const sig = b64UrlEncode(crypto.createHmac('sha256', getSecretKey()).update(signingInput).digest());
  return `${signingInput}.${sig}`;
}

export function verifyAccessToken(token: string): Record<string, any> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [hBytes, pBytes, sig] = parts;
    const header = JSON.parse(b64UrlDecode(hBytes));
    if (!header || typeof header !== 'object' || header.alg !== 'HS256') return null;

    const signingInput = `${hBytes}.${pBytes}`;
    const expectedSig = b64UrlEncode(crypto.createHmac('sha256', getSecretKey()).update(signingInput).digest());
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const payload = JSON.parse(b64UrlDecode(pBytes));
    if (!payload || typeof payload !== 'object') return null;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: string;
  organization: string;
  avatar: string;
  two_factor_enabled: boolean;
  created_at: string;
  last_login_at?: string | null;
}

export function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    organization: u.organization,
    avatar: u.avatar,
    two_factor_enabled: u.two_factor_enabled,
    created_at: u.created_at,
    last_login_at: u.last_login_at || null,
  };
}

export function buildTokenForUser(u: StoredUser): string {
  return createAccessToken({
    sub: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    organization: u.organization,
    avatar: u.avatar,
    two_factor_enabled: u.two_factor_enabled,
  });
}

export function getOptionalUser(req: NextRequest): PublicUser | null {
  const authHeader = (req.headers.get('authorization') || '').trim();
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const payload = verifyAccessToken(token);
  if (!payload || typeof payload.sub !== 'string') return null;

  const stored = getUserById(payload.sub);
  if (stored) {
    if (!stored.is_active) return null;
    return toPublicUser(stored);
  }

  // Stateless serverless fallback: only trusts cryptographically verified HMAC JWT claims
  // when this ephemeral Lambda instance does not hold the creating container's /tmp store.
  if (typeof payload.email === 'string' && payload.email.length > 0 && !payload.typ) {
    return {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : payload.email.split('@')[0],
      role: typeof payload.role === 'string' && ALLOWED_ROLES.has(payload.role) ? payload.role : 'viewer',
      organization: typeof payload.organization === 'string' ? payload.organization : 'Acme Global Infrastructure',
      avatar: typeof payload.avatar === 'string' ? payload.avatar : 'US',
      two_factor_enabled: Boolean(payload.two_factor_enabled ?? true),
      created_at: new Date((typeof payload.iat === 'number' ? payload.iat : Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      last_login_at: null,
    };
  }
  return null;
}

export function hasRole(user: PublicUser, allowed: string[]): boolean {
  return user.role === 'owner' || allowed.includes(user.role);
}

export function verifyRunnerOrAuth(req: NextRequest): { ok: true; caller: string } | { ok: false } {
  const configuredKey = (process.env.SECUREBUILD_API_KEY || '').trim();
  if (configuredKey && configuredKey !== 'your_api_key_here' && configuredKey !== 'change-this-ci-runner-key') {
    const authHeader = (req.headers.get('authorization') || '').trim();
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const keyHdr = (req.headers.get('x-securebuild-key') || '').trim();
    const matchKey = (candidate: string) => {
      const a = Buffer.from(candidate, 'utf8');
      const b = Buffer.from(configuredKey, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    };
    if ((bearer && matchKey(bearer)) || (keyHdr && matchKey(keyHdr))) {
      return { ok: true, caller: 'ci-runner' };
    }
  }
  const user = getOptionalUser(req);
  if (user) return { ok: true, caller: user.email };
  return { ok: false };
}

export function getAllowedOrigins(req?: NextRequest): Set<string> {
  const origins = new Set<string>();
  const rawList = process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000';
  for (const item of rawList.split(',')) {
    const cleaned = item.trim().replace(/\/+$/, '');
    if (cleaned) origins.add(cleaned);
  }
  for (const key of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL']) {
    const host = (process.env[key] || '').trim().replace(/\/+$/, '');
    if (host) {
      origins.add(host.startsWith('http://') || host.startsWith('https://') ? host : `https://${host}`);
    }
  }
  if (req) {
    const reqOrigin = req.nextUrl.origin.replace(/\/+$/, '');
    if (reqOrigin) origins.add(reqOrigin);
  }
  return origins;
}

export function getOAuthProviderConfig(provider: string) {
  const p = provider.trim().toLowerCase();
  if (p === 'google') {
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
    const missing = [
      !clientId ? 'GOOGLE_CLIENT_ID' : null,
      !clientSecret ? 'GOOGLE_CLIENT_SECRET' : null,
    ].filter(Boolean) as string[];
    return { provider: 'google', configured: missing.length === 0, clientId, clientSecret, missing };
  }
  if (p === 'github') {
    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    const missing = [
      !clientId ? 'GITHUB_CLIENT_ID' : null,
      !clientSecret ? 'GITHUB_CLIENT_SECRET' : null,
    ].filter(Boolean) as string[];
    return { provider: 'github', configured: missing.length === 0, clientId, clientSecret, missing };
  }
  return null;
}

export function validateOAuthRedirectUri(redirectUri: string, req: NextRequest): string | null {
  try {
    const parsed = new URL((redirectUri || '').trim());
    const origin = `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, '');
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      getAllowedOrigins(req).has(origin) &&
      parsed.pathname === '/login'
    ) {
      return redirectUri.trim();
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyOAuthIdentity(
  provider: string,
  token: string | undefined | null,
  expectedEmail: string
): Promise<{ ok: true; email: string } | { ok: false; status: number; detail: string }> {
  const cleanToken = (token || '').trim();
  if (!cleanToken) {
    return { ok: false, status: 401, detail: `OAuth verification token required for ${provider} authentication.` };
  }
  const providerNorm = provider.trim().toLowerCase();

  if (providerNorm === 'google') {
    const expectedClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!expectedClientId) {
      return {
        ok: false,
        status: 501,
        detail: 'Google OAuth is not configured on this server (missing GOOGLE_CLIENT_ID).',
      };
    }
    try {
      const resp = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(cleanToken)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!resp.ok) return { ok: false, status: 401, detail: 'Invalid Google OAuth token.' };
      const claims = await resp.json();
      const verifiedEmail = String(claims.email || '').trim().toLowerCase();
      const emailVerified = String(claims.email_verified || '').toLowerCase() === 'true' || claims.email_verified === true;
      if (claims.aud !== expectedClientId || !emailVerified || !verifiedEmail) {
        return { ok: false, status: 401, detail: 'Google OAuth token failed audience or email verification.' };
      }
      if (expectedEmail && verifiedEmail !== expectedEmail) {
        return { ok: false, status: 401, detail: 'Verified OAuth email does not match request.' };
      }
      return { ok: true, email: verifiedEmail };
    } catch {
      return { ok: false, status: 503, detail: 'Unable to reach Google OAuth verification service.' };
    }
  }

  if (providerNorm === 'github') {
    const githubClientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    if (!githubClientId) {
      return {
        ok: false,
        status: 501,
        detail: 'GitHub OAuth is not configured on this server (missing GITHUB_CLIENT_ID).',
      };
    }
    try {
      const resp = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          Accept: 'application/vnd.github+json',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) return { ok: false, status: 401, detail: 'Invalid GitHub OAuth token.' };
      const emailsData = await resp.json();
      const verified = new Set<string>(
        (Array.isArray(emailsData) ? emailsData : [])
          .filter((e: any) => e && typeof e === 'object' && e.verified)
          .map((e: any) => String(e.email || '').trim().toLowerCase())
          .filter(Boolean)
      );
      if (verified.size === 0) {
        return { ok: false, status: 401, detail: 'No verified email found for GitHub account.' };
      }
      if (expectedEmail && !verified.has(expectedEmail)) {
        return { ok: false, status: 401, detail: 'Verified GitHub email does not match request.' };
      }
      return { ok: true, email: expectedEmail || Array.from(verified)[0] };
    } catch {
      return { ok: false, status: 503, detail: 'Unable to reach GitHub OAuth verification service.' };
    }
  }

  return { ok: false, status: 400, detail: 'Unsupported OAuth provider.' };
}
