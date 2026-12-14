'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  CheckCircle2,
  Sun,
  Moon,
  ShieldAlert,
  User,
  Building,
  X,
  Copy,
  KeyRound,
  Loader2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';

type OAuthProvider = 'google' | 'github';

interface ProvidersState {
  google: { configured: boolean; missing_env?: string[] };
  github: { configured: boolean; missing_env?: string[] };
}

export default function LoginPage() {
  const router = useRouter();
  const { login, register, completeOAuthCallback, theme, toggleTheme, showToast } = useApp();

  // Mode: 'signin' | 'register'
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('Acme Global Infrastructure');
  const [rememberMe, setRememberMe] = useState(true);

  // Status
  const [loading, setLoading] = useState(false);
  const [oauthProcessing, setOauthProcessing] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  // OAuth Provider Config State
  const [providers, setProviders] = useState<ProvidersState>({
    google: { configured: false, missing_env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'] },
    github: { configured: false, missing_env: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'] },
  });
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [apiUnreachableError, setApiUnreachableError] = useState<string | null>(null);

  // OAuth Setup Info Dialog (shown only when provider is unconfigured)
  const [setupModal, setSetupModal] = useState<{
    isOpen: boolean;
    provider: OAuthProvider;
  }>({ isOpen: false, provider: 'google' });

  // Discover OAuth configuration & handle OAuth callback query parameters on mount
  useEffect(() => {
    let active = true;

    api.getOAuthProviders()
      .then((res) => {
        if (active && res) {
          setProviders({ google: res.google, github: res.github });
          setApiUnreachableError(res.reachable ? null : (res.errorMessage || 'Backend API is unreachable.'));
        }
      })
      .finally(() => {
        if (active) setProvidersLoaded(true);
      });

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const oauthError = params.get('error');
      const oauthErrDesc = params.get('error_description');
      const code = params.get('code');
      const state = params.get('state');
      const oauthProvider = params.get('oauth_provider') as OAuthProvider | null;

      if (oauthError) {
        setError(oauthErrDesc || `OAuth authorization declined (${oauthError}).`);
        window.history.replaceState({}, '', '/login');
      } else if (code && state && (oauthProvider === 'google' || oauthProvider === 'github')) {
        setOauthProcessing(oauthProvider);
        const redirectUri = `${window.location.origin}/login?oauth_provider=${oauthProvider}`;
        window.history.replaceState({}, '', '/login');

        completeOAuthCallback(oauthProvider, code, state, redirectUri)
          .then(() => {
            if (active) router.push('/dashboard');
          })
          .catch((err: any) => {
            if (active) {
              setError(err?.message || `Failed to complete ${oauthProvider} sign-in.`);
              setOauthProcessing(null);
            }
          });
      }
    }

    return () => {
      active = false;
    };
  }, [completeOAuthCallback, router]);

  // Handle Standard Sign In
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please provide your enterprise email address and password.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      await login(email.trim(), password);
      router.push('/dashboard');
    } catch (err: any) {
      const msg = err?.message || 'Authentication failed. Please check your credentials.';
      if (err?.status === 401) {
        setError(`${msg}. New here? Switch to "Create Account" above to register a password.`);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Standard Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !name.trim()) {
      setError('Please complete all required fields.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      await register(email.trim(), name.trim(), password, 'viewer');
      router.push('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please try a different email.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Google / GitHub OAuth Launch
  const handleOAuthClick = async (provider: OAuthProvider) => {
    setError(null);
    const isConfigured = providers[provider]?.configured;

    if (!isConfigured) {
      setSetupModal({ isOpen: true, provider });
      return;
    }

    setLoading(true);
    try {
      const redirectUri = `${window.location.origin}/login?oauth_provider=${provider}`;
      const { authorize_url } = await api.getOAuthAuthorizeUrl(provider, redirectUri);
      window.location.href = authorize_url;
    } catch (err: any) {
      setError(err?.message || `Unable to launch ${provider} OAuth flow.`);
      setLoading(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    showToast('Copied to clipboard', 'info');
  };

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/login?oauth_provider=${setupModal.provider}`
      : `http://localhost:3000/login?oauth_provider=${setupModal.provider}`;

  if (oauthProcessing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#070B14] p-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 max-w-sm w-full text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center mx-auto text-blue-500">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Verifying {oauthProcessing === 'google' ? 'Google' : 'GitHub'} Identity...
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exchanging OAuth authorization code and provisioning your SecureBuild session.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#070B14] p-4 sm:p-6 transition-colors font-sans">
      {/* Top Navbar */}
      <header className="flex items-center justify-between max-w-6xl w-full mx-auto py-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="font-bold text-slate-900 dark:text-white tracking-tight">
            SecureBuild
          </span>
          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-bold ml-1">
            Enterprise AppSec
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            title="Toggle Dark Mode"
            aria-label="Toggle Dark Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="w-full max-w-md mx-auto my-auto py-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/90 rounded-2xl shadow-xl dark:shadow-2xl p-7 transition-all">
          {/* Header */}
          <div className="text-center space-y-1.5 mb-6">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {authMode === 'signin' ? 'Sign in to SecureBuild' : 'Register Enterprise Account'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {authMode === 'signin'
                ? 'Continuous software supply chain security command center.'
                : 'Create your DevSecOps identity and access the security gateway.'}
            </p>
          </div>

          {/* Social OAuth Buttons */}
          <div className="space-y-2.5 mb-5">
            <button
              type="button"
              onClick={() => handleOAuthClick('google')}
              disabled={loading}
              className="w-full flex items-center justify-between py-2.5 px-4 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-750 transition-all shadow-sm hover:border-slate-300 dark:hover:border-slate-600 active:scale-[0.99] cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>{authMode === 'signin' ? 'Continue with Google' : 'Register with Google'}</span>
              </span>
              {providersLoaded && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    apiUnreachableError
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                      : providers.google.configured
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                  }`}
                >
                  {apiUnreachableError ? 'API Offline' : providers.google.configured ? 'OAuth Ready' : 'Not Configured'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOAuthClick('github')}
              disabled={loading}
              className="w-full flex items-center justify-between py-2.5 px-4 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-[#24292F] hover:bg-[#1B1F23] text-white transition-all shadow-sm active:scale-[0.99] cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
                <span>{authMode === 'signin' ? 'Continue with GitHub' : 'Register with GitHub'}</span>
              </span>
              {providersLoaded && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    apiUnreachableError
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : providers.github.configured
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {apiUnreachableError ? 'API Offline' : providers.github.configured ? 'OAuth Ready' : 'Not Configured'}
                </span>
              )}
            </button>
          </div>

          {/* Divider */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-mono tracking-wider">
              <span className="bg-white dark:bg-slate-900 px-3 text-slate-400">
                Or with enterprise email
              </span>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 mb-5">
            <button
              type="button"
              onClick={() => { setAuthMode('signin'); setError(null); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                authMode === 'signin'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('register'); setError(null); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                authMode === 'register'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* API Reachability Warning */}
          {apiUnreachableError && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
              <span>{apiUnreachableError}</span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          {authMode === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Enterprise Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="user@enterprise.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Stay signed in until logout
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/25 transition-all disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <span>Authenticating SecOps gateway...</span>
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jordan Smith"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Enterprise Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="jordan.smith@enterprise.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Assigned Role
                  </label>
                  <div className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-mono">
                    Viewer (Least Privilege)
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Organization
                  </label>
                  <div className="relative">
                    <Building className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Organization"
                      className="w-full pl-8 pr-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">Min 8 characters</span>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Create a strong password (8+ chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Repeat your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/25 transition-all disabled:opacity-60 cursor-pointer mt-2"
              >
                {loading ? (
                  <span>Registering new account...</span>
                ) : (
                  <>
                    <span>Create Enterprise Account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Security Compliance Badges */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400 dark:text-slate-500 font-mono">
          <span className="flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> SOC2 Type II
          </span>
          <span>•</span>
          <span>FIDO2 / WebAuthn</span>
          <span>•</span>
          <span>256-bit TLS Encryption</span>
        </div>
      </div>

      {/* OAuth Setup Instructions Modal (shown only when provider env credentials are missing) */}
      {setupModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 relative space-y-4">
            <button
              onClick={() => setSetupModal({ ...setupModal, isOpen: false })}
              className="absolute right-4 top-4 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close setup dialog"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {setupModal.provider === 'google' ? 'Google' : 'GitHub'} OAuth Not Configured
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Server environment credentials are required for verified OAuth sign-in.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 block mb-1">
                  1. Add to backend/.env
                </span>
                <pre className="p-2 rounded bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto">
{setupModal.provider === 'google'
  ? 'GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com\nGOOGLE_CLIENT_SECRET=your-client-secret'
  : 'GITHUB_CLIENT_ID=your-github-oauth-client-id\nGITHUB_CLIENT_SECRET=your-github-oauth-secret'}
                </pre>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 block mb-1">
                  2. Register Callback URL with {setupModal.provider === 'google' ? 'Google Cloud' : 'GitHub'}
                </span>
                <div className="flex items-center justify-between gap-2 p-2 rounded bg-slate-900 text-slate-200 font-mono text-[11px]">
                  <span className="truncate">{callbackUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyText(callbackUrl)}
                    className="text-slate-400 hover:text-white shrink-0"
                    title="Copy Callback URL"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSetupModal({ ...setupModal, isOpen: false })}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSetupModal({ ...setupModal, isOpen: false });
                  setAuthMode('register');
                  setError(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-xs"
              >
                Use Email Registration Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-xs text-slate-400 dark:text-slate-600 py-3">
        &copy; 2026 SecureBuild Security Systems Inc. All rights reserved.
      </footer>
    </div>
  );
}
