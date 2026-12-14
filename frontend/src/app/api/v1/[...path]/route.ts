import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { mockVulnerabilityTrends } from '@/lib/mock-data';
import type { Application } from '@/lib/types';
import {
  ALLOWED_ROLES,
  buildTokenForUser,
  createAccessToken,
  enforceAuthRateLimit,
  getClientIp,
  getOAuthProviderConfig,
  getOptionalUser,
  hasRole,
  hashPassword,
  toPublicUser,
  validateOAuthRedirectUri,
  verifyAccessToken,
  verifyOAuthIdentity,
  verifyPassword,
  verifyRunnerOrAuth,
  type PublicUser,
} from '@/lib/server/auth';
import {
  getStore,
  getUserByEmail,
  getUserById,
  persistStore,
  recordAuditLog,
  REGO_POLICY_FALLBACK,
  type StoredUser,
} from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DUMMY_HASH = hashPassword('dummy-timing-constant-placeholder');

const PORT_MAPPINGS: Record<string, { port: number; protocol: string; exposure: string; endpoint: string }> = {
  'payment-gateway': { port: 8443, protocol: 'HTTPS', exposure: 'Public / Ingress', endpoint: 'https://api.payment.securebuild.internal/v1' },
  'user-auth-service': { port: 443, protocol: 'HTTPS', exposure: 'Public / Edge', endpoint: 'https://auth.securebuild.internal' },
  'frontend-dashboard': { port: 443, protocol: 'HTTPS', exposure: 'Public / CDN', endpoint: 'https://portal.securebuild.internal' },
  'inventory-api': { port: 8080, protocol: 'gRPC / HTTP', exposure: 'Internal VPC', endpoint: 'grpc://inventory.internal:8080' },
  'reporting-worker': { port: 9092, protocol: 'Kafka / TCP', exposure: 'Private Subnet', endpoint: 'tcp://reporting-worker.internal:9092' },
};

function jsonError(detail: string, status: number) {
  return NextResponse.json({ detail }, { status });
}

function getProxyBaseUrl(): string | null {
  const raw = (process.env.BACKEND_INTERNAL_URL || process.env.BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return null;
  if (process.env.VERCEL && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw)) {
    return null;
  }
  return raw;
}

async function proxyToFastApi(req: NextRequest, baseUrl: string, routePath: string): Promise<NextResponse> {
  const targetPrefix = baseUrl.endsWith('/api/v1') ? baseUrl : `${baseUrl}/api/v1`;
  const targetUrl = `${targetPrefix}/${routePath}${req.nextUrl.search}`;
  const headers = new Headers();
  for (const key of ['authorization', 'content-type', 'accept', 'x-securebuild-key']) {
    const val = req.headers.get(key);
    if (val) headers.set(key, val);
  }
  const hasBody = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers,
    body: hasBody ? await req.arrayBuffer() : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const respHeaders = new Headers();
  const ct = upstream.headers.get('content-type');
  if (ct) respHeaders.set('content-type', ct);
  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: respHeaders,
  });
}

async function readJsonBody(req: NextRequest): Promise<any> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  return initials || 'US';
}

function completeOAuthLogin(params: {
  provider: string;
  verifiedEmail: string;
  displayName: string;
  avatarOverride?: string;
  ip: string;
}): NextResponse {
  const state = getStore();
  let user = getUserByEmail(params.verifiedEmail);
  if (user && !user.is_active) {
    return jsonError('User account is disabled', 403);
  }

  const cleanName = params.displayName.trim() || params.verifiedEmail.split('@')[0];
  let actionName: string;

  if (!user) {
    user = {
      id: crypto.randomUUID(),
      email: params.verifiedEmail,
      name: cleanName,
      hashed_password: hashPassword(crypto.randomBytes(32).toString('hex')),
      role: 'viewer',
      organization: 'Acme Global Infrastructure',
      avatar: params.avatarOverride || makeInitials(cleanName),
      two_factor_enabled: true,
      is_active: true,
      created_at: new Date().toISOString(),
      last_login_at: new Date().toISOString(),
    };
    state.users.unshift(user);
    persistStore(state);
    actionName = `AUTH_${params.provider.toUpperCase()}_REGISTER_SUCCESS`;
  } else {
    user.last_login_at = new Date().toISOString();
    persistStore(state);
    actionName = `AUTH_${params.provider.toUpperCase()}_LOGIN_SUCCESS`;
  }

  const token = buildTokenForUser(user);
  recordAuditLog({
    action: actionName,
    resource_type: 'user',
    actor_email: user.email,
    actor_name: user.name,
    resource_id: user.id,
    details: { provider: params.provider },
    ip_address: params.ip,
  });

  return NextResponse.json({ token, token_type: 'Bearer', user: toPublicUser(user) });
}

function requireUser(req: NextRequest, allowedRoles?: string[]): { user: PublicUser } | { response: NextResponse } {
  const user = getOptionalUser(req);
  if (!user) {
    return { response: jsonError('Authentication required or token expired', 401) };
  }
  if (allowedRoles && !hasRole(user, allowedRoles)) {
    return { response: jsonError(`Operation requires one of roles: ${allowedRoles.join(', ')}`, 403) };
  }
  return { user };
}

function validateIntegrationUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (h === '169.254.169.254' || h === 'metadata.google.internal') return false;
    return true;
  } catch {
    return false;
  }
}

async function handleRequest(req: NextRequest, pathSegments: string[]): Promise<NextResponse> {
  const cleaned = pathSegments.filter(Boolean);
  const routePath = cleaned.join('/');
  const method = req.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new NextResponse(null, { status: 204 });
  }

  // Optional proxy to an external FastAPI backend when explicitly configured
  const proxyBase = getProxyBaseUrl();
  if (proxyBase) {
    try {
      return await proxyToFastApi(req, proxyBase, routePath);
    } catch {
      return jsonError(`Unable to reach upstream FastAPI backend at ${proxyBase}.`, 502);
    }
  }

  const ip = getClientIp(req);
  const state = getStore();

  // ---------------- AUTH ROUTES ----------------
  if (routePath === 'auth/login' && method === 'POST') {
    const rl = enforceAuthRateLimit(ip);
    if (!rl.ok) return jsonError(rl.message, 429);
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = getUserByEmail(email);
    if (!user || !user.is_active) {
      verifyPassword(password, DUMMY_HASH);
      recordAuditLog({ action: 'AUTH_LOGIN_FAILED', resource_type: 'user', actor_email: email, status: 'FAILED', ip_address: ip });
      return jsonError('Invalid email or password', 401);
    }
    if (!verifyPassword(password, user.hashed_password)) {
      recordAuditLog({ action: 'AUTH_LOGIN_FAILED', resource_type: 'user', actor_email: email, status: 'FAILED', ip_address: ip });
      return jsonError('Invalid email or password', 401);
    }

    user.last_login_at = new Date().toISOString();
    persistStore(state);

    const token = buildTokenForUser(user);
    recordAuditLog({
      action: 'AUTH_LOGIN_SUCCESS',
      resource_type: 'user',
      actor_email: user.email,
      actor_name: user.name,
      resource_id: user.id,
      ip_address: ip,
    });
    return NextResponse.json({ token, token_type: 'Bearer', user: toPublicUser(user) });
  }

  if (routePath === 'auth/register' && method === 'POST') {
    const rl = enforceAuthRateLimit(ip);
    if (!rl.ok) return jsonError(rl.message, 429);
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const password = String(body.password || '');

    if (!email || !name) return jsonError('Name and email are required', 400);
    if (password.length < 8) return jsonError('Password must be at least 8 characters long', 400);
    if (getUserByEmail(email)) return jsonError('User with this email already exists', 400);

    const user: StoredUser = {
      id: crypto.randomUUID(),
      email,
      name,
      hashed_password: hashPassword(password),
      role: 'viewer', // Strict least-privilege for self-registration
      organization: String(body.organization || 'Acme Global Infrastructure').trim() || 'Acme Global Infrastructure',
      avatar: makeInitials(name),
      two_factor_enabled: true,
      is_active: true,
      created_at: new Date().toISOString(),
      last_login_at: new Date().toISOString(),
    };
    state.users.unshift(user);
    persistStore(state);

    const token = buildTokenForUser(user);
    recordAuditLog({
      action: 'AUTH_REGISTER_SUCCESS',
      resource_type: 'user',
      actor_email: user.email,
      actor_name: user.name,
      resource_id: user.id,
      ip_address: ip,
    });
    return NextResponse.json({ token, token_type: 'Bearer', user: toPublicUser(user) });
  }

  if (routePath === 'auth/me' && method === 'GET') {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;
    return NextResponse.json(auth.user);
  }

  if (routePath === 'auth/logout' && method === 'POST') {
    const user = getOptionalUser(req);
    recordAuditLog({
      action: 'AUTH_LOGOUT',
      resource_type: 'user',
      actor_email: user?.email || 'anonymous',
      actor_name: user?.name,
      ip_address: ip,
    });
    return NextResponse.json({ message: 'Successfully logged out' });
  }

  if (routePath === 'auth/oauth/providers' && method === 'GET') {
    const g = getOAuthProviderConfig('google')!;
    const gh = getOAuthProviderConfig('github')!;
    return NextResponse.json({
      google: { configured: g.configured, missing_env: g.missing },
      github: { configured: gh.configured, missing_env: gh.missing },
    });
  }

  if (cleaned[0] === 'auth' && cleaned[1] === 'oauth' && cleaned[3] === 'authorize' && method === 'GET') {
    const provider = cleaned[2].toLowerCase();
    const cfg = getOAuthProviderConfig(provider);
    if (!cfg) return jsonError('Unsupported OAuth provider.', 400);
    if (!cfg.configured) {
      return jsonError(`${provider[0].toUpperCase()}${provider.slice(1)} OAuth is not configured on this server (missing ${cfg.missing.join(', ')}).`, 501);
    }
    const redirectUri = req.nextUrl.searchParams.get('redirect_uri') || '';
    const validRedirect = validateOAuthRedirectUri(redirectUri, req);
    if (!validRedirect) return jsonError('Invalid or unauthorized OAuth redirect_uri.', 400);

    const stateToken = createAccessToken(
      { typ: 'oauth_state', provider, nonce: crypto.randomBytes(16).toString('base64url') },
      600
    );

    if (provider === 'google') {
      const qs = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: validRedirect,
        response_type: 'code',
        scope: 'openid email profile',
        state: stateToken,
        prompt: 'select_account',
      });
      return NextResponse.json({ authorize_url: `https://accounts.google.com/o/oauth2/v2/auth?${qs.toString()}` });
    }
    const qs = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: validRedirect,
      scope: 'read:user user:email',
      state: stateToken,
    });
    return NextResponse.json({ authorize_url: `https://github.com/login/oauth/authorize?${qs.toString()}` });
  }

  if (cleaned[0] === 'auth' && cleaned[1] === 'oauth' && cleaned[3] === 'callback' && method === 'POST') {
    const rl = enforceAuthRateLimit(ip);
    if (!rl.ok) return jsonError(rl.message, 429);
    const provider = cleaned[2].toLowerCase();
    const cfg = getOAuthProviderConfig(provider);
    if (!cfg) return jsonError('Unsupported OAuth provider.', 400);
    if (!cfg.configured) {
      return jsonError(`${provider[0].toUpperCase()}${provider.slice(1)} OAuth is not configured on this server (missing ${cfg.missing.join(', ')}).`, 501);
    }
    const body = await readJsonBody(req);
    const statePayload = verifyAccessToken(String(body.state || '').trim());
    if (!statePayload || statePayload.typ !== 'oauth_state' || statePayload.provider !== provider) {
      return jsonError('Invalid or expired OAuth state parameter.', 401);
    }
    const validRedirect = validateOAuthRedirectUri(String(body.redirect_uri || ''), req);
    if (!validRedirect) return jsonError('Invalid or unauthorized OAuth redirect_uri.', 400);
    const code = String(body.code || '').trim();
    if (!code) return jsonError('Authorization code is required.', 400);

    try {
      if (provider === 'google') {
        const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: cfg.clientId,
            client_secret: cfg.clientSecret,
            redirect_uri: validRedirect,
            grant_type: 'authorization_code',
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (!tokenResp.ok) return jsonError('Failed to exchange Google authorization code.', 401);
        const tokenData = await tokenResp.json();
        const verified = await verifyOAuthIdentity('google', tokenData.id_token, '');
        if (!verified.ok) return jsonError(verified.detail, verified.status);
        let displayName = '';
        if (tokenData.access_token) {
          const infoResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
            signal: AbortSignal.timeout(5000),
          });
          if (infoResp.ok) displayName = String((await infoResp.json()).name || '').trim();
        }
        return completeOAuthLogin({ provider: 'google', verifiedEmail: verified.email, displayName, ip });
      }

      const ghResp = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          code,
          redirect_uri: validRedirect,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!ghResp.ok) return jsonError('Failed to exchange GitHub authorization code.', 401);
      const ghData = await ghResp.json();
      if (!ghData.access_token) return jsonError(ghData.error_description || 'Invalid GitHub authorization code.', 401);

      const ghHeaders = { Authorization: `Bearer ${ghData.access_token}`, Accept: 'application/vnd.github+json' };
      const [userResp, emailsResp] = await Promise.all([
        fetch('https://api.github.com/user', { headers: ghHeaders, signal: AbortSignal.timeout(5000) }),
        fetch('https://api.github.com/user/emails', { headers: ghHeaders, signal: AbortSignal.timeout(5000) }),
      ]);
      if (!emailsResp.ok) return jsonError('Unable to verify GitHub account email.', 401);
      const emailsData = await emailsResp.json();
      const verifiedList = (Array.isArray(emailsData) ? emailsData : []).filter((e: any) => e && e.verified);
      const primary = verifiedList.find((e: any) => e.primary)?.email || verifiedList[0]?.email || '';
      const verifiedEmail = String(primary).trim().toLowerCase();
      if (!verifiedEmail) return jsonError('No verified email address found on your GitHub account.', 401);

      let displayName = '';
      if (userResp.ok) {
        const u = await userResp.json();
        displayName = String(u.name || u.login || '').trim();
      }
      return completeOAuthLogin({ provider: 'github', verifiedEmail, displayName, ip });
    } catch {
      return jsonError(`Unable to reach ${provider} OAuth service.`, 503);
    }
  }

  if (routePath === 'auth/social-login' && method === 'POST') {
    const rl = enforceAuthRateLimit(ip);
    if (!rl.ok) return jsonError(rl.message, 429);
    const body = await readJsonBody(req);
    const provider = String(body.provider || '').trim().toLowerCase();
    const email = String(body.email || '').trim().toLowerCase();
    const verified = await verifyOAuthIdentity(provider, body.id_token, email);
    if (!verified.ok) return jsonError(verified.detail, verified.status);
    return completeOAuthLogin({
      provider,
      verifiedEmail: verified.email,
      displayName: String(body.name || ''),
      avatarOverride: body.avatar ? String(body.avatar) : undefined,
      ip,
    });
  }

  // ---------------- TEAM ROUTES ----------------
  if (routePath === 'auth/team' && method === 'GET') {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;
    const list = state.users.map(toPublicUser);
    if (!list.some((u) => u.id === auth.user.id)) list.unshift(auth.user);
    return NextResponse.json(list);
  }

  if (routePath === 'auth/team/invite' && method === 'POST') {
    const auth = requireUser(req, ['admin', 'owner']);
    if ('response' in auth) return auth.response;
    const body = await readJsonBody(req);
    const role = String(body.role || 'developer');
    if (!ALLOWED_ROLES.has(role)) return jsonError(`Invalid role '${role}'`, 400);
    if (role === 'owner' && auth.user.role !== 'owner') return jsonError('Only organization owners can invite new owners', 403);
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    if (!email || !name) return jsonError('Name and email are required', 400);
    if (getUserByEmail(email)) return jsonError('Team member with this email already exists', 400);

    const invited: StoredUser = {
      id: crypto.randomUUID(),
      email,
      name,
      hashed_password: hashPassword(crypto.randomBytes(32).toString('base64url')),
      role,
      organization: auth.user.organization || 'Acme Global Infrastructure',
      avatar: makeInitials(name),
      two_factor_enabled: false,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    state.users.unshift(invited);
    persistStore(state);
    recordAuditLog({ action: 'TEAM_INVITE_SENT', resource_type: 'user', actor_email: auth.user.email, actor_name: auth.user.name, resource_id: invited.id, details: { invited_email: email, role }, ip_address: ip });
    return NextResponse.json(toPublicUser(invited));
  }

  if (cleaned[0] === 'auth' && cleaned[1] === 'team' && cleaned[2] && cleaned[3] === 'role' && method === 'PATCH') {
    const auth = requireUser(req, ['admin', 'owner']);
    if ('response' in auth) return auth.response;
    const body = await readJsonBody(req);
    const role = String(body.role || '');
    if (!ALLOWED_ROLES.has(role)) return jsonError(`Invalid role '${role}'`, 400);
    const target = getUserById(cleaned[2]);
    if (!target) return jsonError('Member not found', 404);
    if (role === 'owner' && auth.user.role !== 'owner') return jsonError('Only organization owners can grant the owner role', 403);
    if (['owner', 'admin'].includes(target.role) && auth.user.role !== 'owner' && target.id !== auth.user.id) {
      return jsonError('Only organization owners can modify administrative roles', 403);
    }
    target.role = role;
    persistStore(state);
    recordAuditLog({ action: 'TEAM_ROLE_UPDATED', resource_type: 'user', actor_email: auth.user.email, resource_id: target.id, details: { new_role: role }, ip_address: ip });
    return NextResponse.json(toPublicUser(target));
  }

  if (cleaned[0] === 'auth' && cleaned[1] === 'team' && cleaned[2] && method === 'DELETE') {
    const auth = requireUser(req, ['admin', 'owner']);
    if ('response' in auth) return auth.response;
    const idx = state.users.findIndex((u) => u.id === cleaned[2]);
    if (idx === -1) return jsonError('Member not found', 404);
    if (state.users[idx].role === 'owner') return jsonError('Cannot delete organization owner', 400);
    if (state.users[idx].role === 'admin' && auth.user.role !== 'owner') return jsonError('Only owners can remove an administrator', 403);
    state.users.splice(idx, 1);
    persistStore(state);
    recordAuditLog({ action: 'TEAM_MEMBER_REMOVED', resource_type: 'user', actor_email: auth.user.email, resource_id: cleaned[2], ip_address: ip });
    return NextResponse.json({ message: 'Member removed successfully' });
  }

  // ---------------- GATES (Runner API key OR User JWT) ----------------
  if (routePath === 'gates/evaluate' && (method === 'GET' || method === 'POST')) {
    const callerAuth = verifyRunnerOrAuth(req);
    if (!callerAuth.ok) return jsonError('Authentication required or token expired', 401);
    const body = method === 'POST' ? await readJsonBody(req) : {};
    const appId = req.nextUrl.searchParams.get('application_id') || body.application_id;
    const buildId = req.nextUrl.searchParams.get('build_id') || body.build_id;
    const fmt = req.nextUrl.searchParams.get('format');
    const app = state.applications.find((a) => a.id === appId || a.name === appId);
    const violations: string[] = [];
    let crit = 0;
    let high = 0;

    if (!app) {
      violations.push('TARGET_NOT_FOUND: Application or build could not be resolved in database (fail-closed).');
    } else {
      crit = app.vulnCount?.critical || 0;
      high = app.vulnCount?.high || 0;
      const isEnforced = (ruleId: string) => state.policies.find((p) => p.rule_id === ruleId)?.enforced ?? true;
      if (isEnforced('deny_critical_vulnerabilities') && crit > 0) {
        violations.push(`CRITICAL: ${crit} critical vulnerabilities found (threshold: 0)`);
      }
      if (isEnforced('deny_excessive_high_vulnerabilities') && high > 5) {
        violations.push(`HIGH: ${high} high vulnerabilities exceed threshold of 5`);
      }
      if (isEnforced('deny_hardcoded_secrets') && Array.isArray(body.secrets) && body.secrets.length > 0) {
        violations.push(`SECRETS: ${body.secrets.length} hardcoded secrets detected — all must be removed`);
      }
      if (isEnforced('deny_banned_licenses') && Array.isArray(body.licenses) && body.licenses.includes('AGPL-3.0')) {
        violations.push('LICENSE: AGPL-3.0 dependency detected — not permitted in any environment');
      }
    }

    const allowed = violations.length === 0;
    const gateStatus = allowed ? 'PASS' : 'FAIL';
    if (fmt === 'json' || (req.headers.get('accept') || '').includes('application/json')) {
      return NextResponse.json({
        gate_status: gateStatus,
        status: gateStatus,
        allowed,
        violations,
        summary: { critical: crit, high, application_id: app?.id || appId || null, application_name: app?.name || null, build_id: buildId || null },
      });
    }
    return new NextResponse(gateStatus, { status: 200, headers: { 'content-type': 'text/plain' } });
  }

  if (routePath === 'gates/policy' && method === 'POST') {
    const callerAuth = verifyRunnerOrAuth(req);
    if (!callerAuth.ok) return jsonError('Authentication required or token expired', 401);
    const body = await readJsonBody(req);
    const v = body.vulnerabilities || {};
    const crit = Number(v.critical || 0);
    const high = Number(v.high || 0);
    const med = Number(v.medium || 0);
    const secrets = Array.isArray(body.secrets) ? body.secrets : [];
    const licenses = Array.isArray(body.licenses) ? body.licenses : [];
    const env = String(body.environment || 'staging').toLowerCase();
    const violations: string[] = [];
    if (crit > 0) violations.push(`CRITICAL: ${crit} critical vulnerabilities found (threshold: 0)`);
    if (high > 5) violations.push(`HIGH: ${high} high vulnerabilities exceed threshold of 5`);
    if (med > 20) violations.push(`MEDIUM: ${med} medium vulnerabilities exceed threshold of 20`);
    if (secrets.length > 0) violations.push(`SECRETS: ${secrets.length} hardcoded secrets detected — all must be removed`);
    if (licenses.includes('AGPL-3.0')) violations.push('LICENSE: AGPL-3.0 dependency detected — not permitted in any environment');
    if (env === 'prod' && licenses.includes('GPL-3.0')) violations.push('LICENSE: GPL-3.0 dependency detected — not permitted in production');
    const allowed = violations.length === 0;
    return NextResponse.json({ allow: allowed, gate_status: allowed ? 'PASS' : 'FAIL', violations });
  }

  // All remaining routes require an authenticated user JWT
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  const user = auth.user;

  // ---------------- DASHBOARD ----------------
  if (routePath === 'dashboard/overview' && method === 'GET') {
    const apps = state.applications;
    const vulns = state.vulnerabilities;
    const crit = vulns.filter((v) => String(v.severity).toLowerCase() === 'critical').length;
    const high = vulns.filter((v) => String(v.severity).toLowerCase() === 'high').length;
    const med = vulns.filter((v) => String(v.severity).toLowerCase() === 'medium').length;
    const low = vulns.filter((v) => String(v.severity).toLowerCase() === 'low').length;
    const openRem = state.remediations.filter((r) => ['pending', 'in_progress', 'testing', 'Pending'].includes(String(r.status))).length;
    const avgRisk = apps.length ? Math.round((apps.reduce((s, a) => s + (a.riskScore || 0), 0) / apps.length) * 10) / 10 : 0;
    const kev = vulns.filter((v) => Boolean(v.cisaKev)).length;
    const highEpss = vulns.filter((v) => (v.cvss || 0) >= 7.5).length;

    return NextResponse.json({
      totalApps: apps.length,
      total_apps: apps.length,
      activeVulnerabilities: vulns.length,
      active_vulnerabilities: vulns.length,
      criticalVulnerabilities: crit,
      critical_vulnerabilities: crit,
      highVulnerabilities: high,
      high_vulnerabilities: high,
      mediumVulnerabilities: med,
      medium_vulnerabilities: med,
      lowVulnerabilities: low,
      low_vulnerabilities: low,
      openRemediations: openRem,
      open_remediations: openRem,
      overallRiskScore: avgRisk,
      overall_risk_score: avgRisk,
      cisaKevActive: kev,
      cisa_kev_active: kev,
      highEpssCount: highEpss,
      high_epss_count: highEpss,
    });
  }

  if (routePath === 'dashboard/risk-matrix' && method === 'GET') {
    return NextResponse.json(
      state.applications.map((a) => ({
        application_id: a.id,
        application_name: a.name,
        environment: a.environment,
        risk_score: a.riskScore,
        risk_level: a.riskScore >= 75 ? 'critical' : a.riskScore >= 50 ? 'high' : 'medium',
      }))
    );
  }

  if (routePath === 'dashboard/recent-activity' && method === 'GET') {
    return NextResponse.json(state.recentActivity);
  }

  if (routePath === 'dashboard/vulnerability-trends' && method === 'GET') {
    return NextResponse.json(mockVulnerabilityTrends);
  }

  // ---------------- APPLICATIONS ----------------
  if (routePath === 'applications' && method === 'GET') {
    return NextResponse.json(state.applications);
  }

  if (routePath === 'applications' && method === 'POST') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const body = await readJsonBody(req);
    const created: Application = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      name: String(body.name || 'unnamed-service').trim(),
      repository_url: String(body.repository_url || ''),
      environment: String(body.environment || 'Dev'),
      language: String(body.language || 'TypeScript'),
      description: String(body.description || ''),
      riskScore: 0,
      lastScanDate: new Date().toISOString(),
      cloudProvider: 'AWS',
      compliance: ['SOC 2'],
      vulnCount: { critical: 0, high: 0, medium: 0, low: 0 },
    };
    state.applications.unshift(created);
    persistStore(state);
    recordAuditLog({ action: 'APPLICATION_CREATED', resource_type: 'application', actor_email: user.email, actor_name: user.name, resource_id: created.id, details: { name: created.name }, ip_address: ip });
    return NextResponse.json(created);
  }

  if (cleaned[0] === 'applications' && cleaned[1] && method === 'GET') {
    const app = state.applications.find((a) => a.id === cleaned[1] || a.name === cleaned[1]);
    if (!app) return jsonError('Application not found', 404);
    return NextResponse.json(app);
  }

  if (cleaned[0] === 'applications' && cleaned[1] && method === 'PUT') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const app = state.applications.find((a) => a.id === cleaned[1]);
    if (!app) return jsonError('Application not found', 404);
    const body = await readJsonBody(req);
    Object.assign(app, {
      name: body.name ?? app.name,
      repository_url: body.repository_url ?? app.repository_url,
      environment: body.environment ?? app.environment,
      language: body.language ?? app.language,
      description: body.description ?? app.description,
    });
    persistStore(state);
    return NextResponse.json(app);
  }

  if (cleaned[0] === 'applications' && cleaned[1] && method === 'DELETE') {
    if (!hasRole(user, ['admin', 'owner'])) {
      return jsonError('Operation requires one of roles: admin, owner', 403);
    }
    const idx = state.applications.findIndex((a) => a.id === cleaned[1]);
    if (idx === -1) return jsonError('Application not found', 404);
    state.applications.splice(idx, 1);
    persistStore(state);
    recordAuditLog({ action: 'APPLICATION_DELETED', resource_type: 'application', actor_email: user.email, resource_id: cleaned[1], ip_address: ip });
    return NextResponse.json({ success: true });
  }

  // ---------------- VULNERABILITIES ----------------
  if (routePath === 'vulnerabilities' && method === 'GET') {
    const sev = (req.nextUrl.searchParams.get('severity') || '').toLowerCase();
    const st = (req.nextUrl.searchParams.get('status') || '').toLowerCase();
    const list = state.vulnerabilities.filter((v) => {
      if (sev && sev !== 'all' && String(v.severity).toLowerCase() !== sev) return false;
      if (st && st !== 'all' && String(v.status).toLowerCase() !== st) return false;
      return true;
    });
    return NextResponse.json(list);
  }

  if (cleaned[0] === 'vulnerabilities' && cleaned[1] === 'affected-applications' && cleaned[2] && method === 'GET') {
    return NextResponse.json(state.applications.slice(0, 2));
  }

  if (cleaned[0] === 'vulnerabilities' && cleaned[1] && cleaned[2] === 'status' && method === 'PATCH') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const v = state.vulnerabilities.find((x) => x.id === cleaned[1] || x.cveId === cleaned[1]);
    if (!v) return jsonError('Vulnerability not found', 404);
    v.status = req.nextUrl.searchParams.get('status') || v.status;
    persistStore(state);
    return NextResponse.json(v);
  }

  if (cleaned[0] === 'vulnerabilities' && cleaned[1] && method === 'GET') {
    const v = state.vulnerabilities.find((x) => x.cveId === cleaned[1] || x.id === cleaned[1]);
    if (!v) return jsonError('Vulnerability not found', 404);
    return NextResponse.json(v);
  }

  // ---------------- SCANS ----------------
  if (routePath === 'scans' && method === 'GET') {
    return NextResponse.json(state.scans);
  }

  if (cleaned[0] === 'scans' && cleaned[1] === 'trigger' && cleaned[2] && method === 'POST') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const app = state.applications.find((a) => a.id === cleaned[2] || a.name === cleaned[2]);
    if (!app) return jsonError('Application not found', 404);
    const nowIso = new Date().toISOString();
    const record = {
      id: `scan-${crypto.randomUUID().slice(0, 8)}`,
      application_id: app.id,
      app: app.name,
      app_name: app.name,
      scan_type: 'osv+cli',
      type: 'OSV / CLI Check',
      status: 'NOT_INSTALLED',
      findings_count: 0,
      critical_count: 0,
      high_count: 0,
      medium_count: 0,
      low_count: 0,
      raw_output: 'CLI scanners (semgrep, gitleaks, grype, syft, trivy) are not installed in the serverless Next.js runtime. Deploy a worker or FastAPI container with scanner binaries to execute local binary scans.',
      started_at: nowIso,
      completed_at: nowIso,
      timestamp: nowIso,
    };
    state.scans.unshift(record);
    persistStore(state);
    recordAuditLog({ action: 'SCAN_TRIGGERED', resource_type: 'application', actor_email: user.email, resource_id: app.id, details: { status: 'NOT_INSTALLED' }, ip_address: ip });
    return NextResponse.json(record);
  }

  if (routePath === 'scans/trigger-all' && method === 'POST') {
    if (!hasRole(user, ['security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: security_engineer, admin, owner', 403);
    }
    const nowIso = new Date().toISOString();
    const created = state.applications.map((app) => ({
      id: `scan-${crypto.randomUUID().slice(0, 8)}`,
      application_id: app.id,
      app: app.name,
      app_name: app.name,
      scan_type: 'osv+cli',
      type: 'OSV / CLI Check',
      status: 'NOT_INSTALLED',
      findings_count: 0,
      critical_count: 0,
      high_count: 0,
      medium_count: 0,
      low_count: 0,
      raw_output: 'CLI scanner binaries are not installed in the Vercel serverless runtime.',
      started_at: nowIso,
      completed_at: nowIso,
      timestamp: nowIso,
    }));
    state.scans.unshift(...created);
    persistStore(state);
    return NextResponse.json(created);
  }

  // ---------------- SBOM ----------------
  if (routePath === 'sboms/components' && method === 'GET') {
    const search = (req.nextUrl.searchParams.get('search') || '').toLowerCase();
    const license = (req.nextUrl.searchParams.get('license') || '').toLowerCase();
    const list = state.sbomComponents.filter((c) => {
      if (search && !String(c.name || '').toLowerCase().includes(search)) return false;
      if (license && !String(c.license || '').toLowerCase().includes(license)) return false;
      return true;
    });
    return NextResponse.json(list);
  }

  if (cleaned[0] === 'sboms' && cleaned[2] === 'export' && method === 'GET') {
    return NextResponse.json({
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      serialNumber: `urn:uuid:${crypto.randomUUID()}`,
      version: 1,
      metadata: { timestamp: new Date().toISOString(), component: { name: cleaned[1], type: 'application' } },
      components: state.sbomComponents,
    });
  }

  // ---------------- REMEDIATION ----------------
  if (routePath === 'remediation' && method === 'GET') {
    return NextResponse.json(state.remediations);
  }

  if (cleaned[0] === 'remediation' && cleaned[1] && (cleaned[2] === 'approve' || cleaned[2] === 'reject') && method === 'POST') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const item = state.remediations.find((r) => r.id === cleaned[1]);
    if (!item) return jsonError('Remediation workflow not found', 404);
    const nextStatus = cleaned[2] === 'approve' ? 'Validated' : 'Rejected';
    item.status = nextStatus;
    persistStore(state);
    recordAuditLog({ action: cleaned[2] === 'approve' ? 'REMEDIATION_APPROVED' : 'REMEDIATION_REJECTED', resource_type: 'remediation', actor_email: user.email, resource_id: cleaned[1], ip_address: ip });
    return NextResponse.json({ message: `Remediation ${nextStatus.toLowerCase()}`, status: nextStatus });
  }

  // ---------------- PIPELINES ----------------
  if (routePath === 'pipelines' && method === 'GET') {
    return NextResponse.json(state.pipelines);
  }

  if (cleaned[0] === 'pipelines' && cleaned[1] === 'trigger' && cleaned[2] && method === 'POST') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const app = state.applications.find((a) => a.id === cleaned[2] || a.name === cleaned[2]);
    if (!app) return jsonError('Application not found', 404);
    const run = {
      id: `pipe-${crypto.randomUUID().slice(0, 6)}`,
      app: app.name,
      branch: 'main',
      commit: crypto.randomBytes(4).toString('hex'),
      status: (app.vulnCount?.critical || 0) > 0 ? 'Failed' : 'Passed',
      gateDecision: (app.vulnCount?.critical || 0) > 0 ? 'FAIL' : 'PASS',
      duration: '1m 12s',
      startedAt: new Date().toISOString(),
    };
    state.pipelines.unshift(run);
    persistStore(state);
    return NextResponse.json(run);
  }

  if (cleaned[0] === 'pipelines' && cleaned[1] && cleaned[2] === 'rerun' && method === 'POST') {
    if (!hasRole(user, ['developer', 'security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: developer, security_engineer, admin, owner', 403);
    }
    const existing = state.pipelines.find((p) => p.id === cleaned[1]);
    if (!existing) return jsonError('Pipeline run not found', 404);
    return NextResponse.json({ ...existing, startedAt: new Date().toISOString() });
  }

  // ---------------- POLICIES ----------------
  if (routePath === 'policies' && method === 'GET') {
    return NextResponse.json(state.policies);
  }

  if (routePath === 'policies/rego' && method === 'GET') {
    return NextResponse.json({ content: REGO_POLICY_FALLBACK, path: 'policies/security-gates.rego' });
  }

  if (cleaned[0] === 'policies' && cleaned[1] && cleaned[2] === 'toggle' && method === 'PATCH') {
    if (!hasRole(user, ['security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: security_engineer, admin, owner', 403);
    }
    const policy = state.policies.find((p) => p.rule_id === cleaned[1] || p.id === cleaned[1]);
    if (!policy) return jsonError('Policy rule not found', 404);
    policy.enforced = !policy.enforced;
    policy.updated_at = new Date().toISOString();
    persistStore(state);
    recordAuditLog({ action: 'POLICY_UPDATE', resource_type: 'policy', actor_email: user.email, resource_id: policy.rule_id, details: { enforced: policy.enforced }, ip_address: ip });
    return NextResponse.json(policy);
  }

  // ---------------- ATTACK SURFACE ----------------
  if (routePath === 'attack-surface' && method === 'GET') {
    const assets = state.applications.map((app) => {
      const mapping = PORT_MAPPINGS[app.name] || { port: 8080, protocol: 'HTTP', exposure: 'Internal VPC', endpoint: `http://${app.name}.internal` };
      const isPublic = mapping.exposure.toLowerCase().includes('public');
      const isHighRisk = (app.riskScore || 0) >= 70;
      const crit = app.vulnCount?.critical || 0;
      const high = app.vulnCount?.high || 0;
      const total = crit + high + (app.vulnCount?.medium || 0) + (app.vulnCount?.low || 0);
      return {
        id: app.id,
        name: app.name,
        repository: app.repository_url || `https://github.com/securebuild/${app.name}`,
        environment: app.environment,
        criticality: isHighRisk ? 'Tier 1 — Mission Critical' : 'Tier 2 — Standard',
        risk_score: app.riskScore,
        port: mapping.port,
        protocol: mapping.protocol,
        exposure: mapping.exposure,
        endpoint: mapping.endpoint,
        is_public: isPublic,
        technologies_count: Math.max(4, Math.floor(state.sbomComponents.length / Math.max(1, state.applications.length))),
        critical_vulnerabilities: crit,
        high_vulnerabilities: high,
        total_vulnerabilities: total,
        vulnerabilities: { critical: crit, high, total },
        status: 'active',
      };
    });
    const publicCount = assets.filter((a) => a.is_public).length;
    return NextResponse.json({
      summary: {
        total_assets: assets.length,
        tier1_critical_assets: assets.filter((a) => a.risk_score >= 70).length,
        total_endpoints: assets.length,
        public_facing: publicCount,
        public_assets: publicCount,
        internal_mesh: assets.length - publicCount,
        internal_assets: assets.length - publicCount,
        total_exposed_ports: assets.length,
        high_criticality_assets: assets.filter((a) => a.risk_score >= 70).length,
      },
      assets,
    });
  }

  // ---------------- MONITORING ----------------
  if (routePath === 'monitoring/status' && method === 'GET') {
    const nowIso = new Date().toISOString();
    return NextResponse.json({
      engine_status: 'Healthy & On-Demand (Serverless)',
      last_scan_completed_at: state.scans[0]?.completed_at || nowIso,
      next_scheduled_run: new Date(Date.now() + 3600 * 1000).toISOString(),
      monitoring_frequency: 'On-Demand / Every 6 Hours (Cron)',
      advisory_feeds: [
        { feed: 'Google OSV.dev (Open Source Vulnerabilities)', status: 'Online', latency_ms: 112, last_sync: nowIso, records_tracked: 'Live API' },
        { feed: 'NIST NVD 2.0', status: 'Not Configured', latency_ms: 0, last_sync: nowIso, records_tracked: 'API key optional' },
        { feed: 'GitHub Advisory Database (GHSA)', status: 'Online', latency_ms: 145, last_sync: nowIso, records_tracked: 'Public GraphQL' },
        { feed: 'CISA KEV Catalog', status: 'Online', latency_ms: 98, last_sync: nowIso, records_tracked: 'Public JSON' },
      ],
      applications_requiring_rescan: state.applications.slice(0, 3).map((a) => ({
        id: a.id,
        name: a.name,
        environment: a.environment,
        last_scanned: a.lastScanDate,
        urgency: String(a.environment).toLowerCase() === 'prod' ? 'High' : 'Standard',
      })),
      recent_advisories: state.vulnerabilities.slice(0, 5).map((v) => ({
        cve_id: v.cveId,
        title: v.title,
        severity: String(v.severity).toLowerCase(),
        published_at: v.publishedDate,
      })),
      metrics: {
        monitored_apps_count: state.applications.length,
        pending_rescan_count: Math.min(3, state.applications.length),
        drift_alerts_24h: 0,
        blocked_deployments_24h: state.pipelines.filter((p) => p.gateDecision === 'FAIL').length,
      },
    });
  }

  if (routePath === 'monitoring/sync-advisories' && method === 'POST') {
    if (!hasRole(user, ['security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: security_engineer, admin, owner', 403);
    }
    let syncedCount = 0;
    try {
      const osvResp = await fetch('https://api.osv.dev/v1/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ package: { name: 'requests', ecosystem: 'PyPI' } }),
        signal: AbortSignal.timeout(5000),
      });
      if (osvResp.ok) {
        const osvData = await osvResp.json();
        syncedCount = Array.isArray(osvData.vulns) ? osvData.vulns.length : 0;
      }
    } catch {
      return jsonError('Unable to reach Google OSV.dev advisory feed.', 503);
    }
    recordAuditLog({ action: 'ADVISORY_FEED_SYNC', resource_type: 'threat_intelligence', actor_email: user.email, resource_id: 'osv', details: { synced_records: syncedCount }, ip_address: ip });
    return NextResponse.json({
      status: 'completed',
      synced_count: syncedCount,
      message: `Synchronized ${syncedCount} live advisories from Google OSV.dev.`,
      synced_at: new Date().toISOString(),
    });
  }

  // ---------------- INTEGRATIONS ----------------
  if (routePath === 'integrations' && method === 'GET') {
    return NextResponse.json(
      state.integrations.map(({ config, ...rest }) => ({
        ...rest,
        api_url: config?.api_url || null,
      }))
    );
  }

  if (cleaned[0] === 'integrations' && cleaned[1] && cleaned[2] === 'test' && method === 'POST') {
    if (!hasRole(user, ['security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: security_engineer, admin, owner', 403);
    }
    const item = state.integrations.find((i) => i.name === cleaned[1]);
    if (!item) return jsonError('Integration not found', 404);
    if (item.name === 'osv') {
      try {
        const r = await fetch('https://api.osv.dev/v1/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ package: { name: 'requests', ecosystem: 'PyPI' } }),
          signal: AbortSignal.timeout(5000),
        });
        item.status = r.ok ? 'connected' : 'error';
        item.last_synced_at = new Date().toISOString();
        persistStore(state);
        return NextResponse.json({ name: item.name, title: item.title, status: item.status, message: r.ok ? 'Live OSV.dev API reachable.' : `HTTP ${r.status}` });
      } catch {
        return NextResponse.json({ name: item.name, title: item.title, status: 'error', message: 'Unable to reach OSV.dev API.' });
      }
    }
    if (item.name === 'opa') {
      return NextResponse.json({ name: item.name, title: item.title, status: 'connected', message: 'Embedded fail-closed policy evaluator ready.' });
    }
    return NextResponse.json({
      name: item.name,
      title: item.title,
      status: item.config?.api_token_configured ? 'configured' : 'not_configured',
      message: item.config?.api_token_configured
        ? 'Credentials saved. Connect a FastAPI backend worker for live CLI/provider verification.'
        : 'Not configured (CLI binaries are not installed in serverless runtime).',
    });
  }

  if (cleaned[0] === 'integrations' && cleaned[1] && cleaned[2] === 'configure' && method === 'POST') {
    if (!hasRole(user, ['admin', 'owner'])) {
      return jsonError('Operation requires one of roles: admin, owner', 403);
    }
    const item = state.integrations.find((i) => i.name === cleaned[1]);
    if (!item) return jsonError('Integration not found', 404);
    const body = await readJsonBody(req);
    if (body.api_url && !validateIntegrationUrl(String(body.api_url))) {
      return jsonError('Invalid or disallowed integration API URL.', 400);
    }
    item.config = {
      ...(item.config || {}),
      api_url: body.api_url || item.config?.api_url || '',
      api_token_configured: Boolean(body.api_token) || Boolean(item.config?.api_token_configured),
    };
    item.status = 'configured';
    item.last_synced_at = new Date().toISOString();
    persistStore(state);
    recordAuditLog({ action: 'INTEGRATION_CONFIGURED', resource_type: 'integration', actor_email: user.email, resource_id: item.name, ip_address: ip });
    const { config, ...safeItem } = item;
    return NextResponse.json({ ...safeItem, api_url: config?.api_url || null });
  }

  if (cleaned[0] === 'integrations' && cleaned[1] && cleaned[2] === 'disconnect' && method === 'POST') {
    if (!hasRole(user, ['admin', 'owner'])) {
      return jsonError('Operation requires one of roles: admin, owner', 403);
    }
    const item = state.integrations.find((i) => i.name === cleaned[1]);
    if (!item) return jsonError('Integration not found', 404);
    item.config = {};
    item.status = 'not_configured';
    persistStore(state);
    return NextResponse.json({ message: `Disconnected ${item.title}`, status: 'not_configured' });
  }

  // ---------------- AUDIT LOGS ----------------
  if (routePath === 'audit' && method === 'GET') {
    if (!hasRole(user, ['security_engineer', 'admin', 'owner'])) {
      return jsonError('Operation requires one of roles: security_engineer, admin, owner', 403);
    }
    const actionFilter = (req.nextUrl.searchParams.get('action') || '').toLowerCase();
    const logs = actionFilter
      ? state.auditLogs.filter((l) => l.action.toLowerCase().includes(actionFilter))
      : state.auditLogs;
    return NextResponse.json(logs);
  }

  return jsonError(`API endpoint '/api/v1/${routePath}' not found`, 404);
}

type RouteCtx = { params: Promise<{ path?: string[] }> };

export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return handleRequest(req, path);
}
export async function POST(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return handleRequest(req, path);
}
export async function PUT(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return handleRequest(req, path);
}
export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return handleRequest(req, path);
}
export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return handleRequest(req, path);
}
export async function OPTIONS(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return handleRequest(req, path);
}
