'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useApp } from '@/context/AppContext';
import { 
  User, 
  ShieldCheck, 
  Key, 
  Bell, 
  Palette, 
  Moon, 
  Sun, 
  Laptop, 
  Check, 
  Copy, 
  Trash2, 
  Plus, 
  ExternalLink,
  Lock,
  Save,
  Sparkles,
  Smartphone,
  Globe
} from 'lucide-react';

export default function SettingsPage() {
  const { user, updateUser, theme, setTheme } = useApp();
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'api-keys' | 'appearance' | 'notifications'>('profile');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [org, setOrg] = useState(user?.organization || 'Acme Global Infrastructure');
  const [role, setRole] = useState(user?.role || 'Lead SecOps Engineer');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setOrg(user.organization || 'Acme Global Infrastructure');
      setRole(user.role || 'Lead SecOps Engineer');
    }
  }, [user]);

  // API Keys state
  const [apiKeys, setApiKeys] = useState([
    { id: 'key_1', name: 'Jenkins CI/CD Agent Token', prefix: 'sb_live_7e48...9f', created: '2026-08-15', lastUsed: '5 mins ago', scope: 'Full Scanner & Gate Write' },
    { id: 'key_2', name: 'GitLab Security Hook', prefix: 'sb_live_051e...3b', created: '2026-09-02', lastUsed: '1 hour ago', scope: 'SBOM Read & Ingestion' },
    { id: 'key_3', name: 'Local CLI / Dev Token', prefix: 'sb_test_cc4f...aa', created: '2026-09-20', lastUsed: 'Yesterday', scope: 'Read-only' },
  ]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUser({ name, email, organization: org, role });
    setSaveFeedback('✓ Profile settings saved successfully.');
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  const handleCopyKey = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleGenerateKey = () => {
    const newId = `key_${Date.now()}`;
    const newKey = {
      id: newId,
      name: 'New Automated Service Token',
      prefix: `sb_live_${Math.random().toString(36).substring(2, 6)}...${Math.random().toString(36).substring(2, 4)}`,
      created: 'Just now',
      lastUsed: 'Never',
      scope: 'Full Access'
    };
    setApiKeys([newKey, ...apiKeys]);
    setSaveFeedback('✓ Created new API token: Copy token value now as it will not be displayed again.');
    setTimeout(() => setSaveFeedback(null), 5000);
  };

  const handleDeleteKey = (id: string) => {
    setApiKeys(apiKeys.filter(k => k.id !== id));
    setSaveFeedback('✓ Revoked API token.');
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account & Platform Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Manage SecOps identity, authentication credentials, API keys, and theme preferences.
        </p>
      </div>

      {saveFeedback && (
        <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 rounded-lg animate-fadeIn flex items-center justify-between">
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {[
          { id: 'profile', label: 'Profile & Team', icon: User },
          { id: 'security', label: 'Security & 2FA', icon: ShieldCheck },
          { id: 'api-keys', label: 'API Keys & Webhooks', icon: Key },
          { id: 'appearance', label: 'Appearance & Theme', icon: Palette },
          { id: 'notifications', label: 'Alert Preferences', icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-all ${
                isActive
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROFILE & IDENTITY */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Security Practitioner Profile</CardTitle>
                  <CardDescription>Personal details and organization mapping</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="flex items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-md">
                      {user?.avatar || (name ? name.slice(0, 2).toUpperCase() : 'US')}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{name}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{role}</p>
                      <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                        Organization: {org}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Enterprise Email
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Role / Designation
                      </label>
                      <input
                        type="text"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Organization
                      </label>
                      <input
                        type="text"
                        value={org}
                        onChange={(e) => setOrg(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div className="pt-3 flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-2xs transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Changes
                    </button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Workstation Permissions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Security Gate Override</span>
                  <Badge variant="success" size="xs">Authorized</Badge>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Auto-PR Generation</span>
                  <Badge variant="success" size="xs">Enabled</Badge>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">SBOM Export Format</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">CycloneDX 1.5</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">User UID</span>
                  <span className="font-mono text-slate-400 text-[10px]">{user?.id}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: SECURITY & 2FA */}
      {activeTab === 'security' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Multi-Factor Authentication (MFA / 2FA)</CardTitle>
                <CardDescription>Hardened authentication for administrative actions</CardDescription>
              </div>
              <Badge variant="success" size="xs" dot>Active & Enforced</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 rounded-lg">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Authenticator App (TOTP)</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Configured via YubiKey / Google Authenticator</p>
                  </div>
                </div>
                <button className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md">
                  Reconfigure
                </button>
              </div>

              <div className="pt-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">Active Workstation Sessions</h4>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  <div className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">macOS • Chrome 128 (Current Session)</p>
                      <p className="text-[11px] text-slate-500 font-mono">IP: 192.168.1.104 • San Francisco, CA</p>
                    </div>
                    <Badge variant="success" size="xs">Active Now</Badge>
                  </div>
                  <div className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">Linux CLI Runner • curl/8.5.0</p>
                      <p className="text-[11px] text-slate-500 font-mono">IP: 10.0.4.12 • Cluster Agent 04</p>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">Last active 14m ago</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: API KEYS & WEBHOOKS */}
      {activeTab === 'api-keys' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Personal Access Tokens</CardTitle>
                <CardDescription>Authenticate CI/CD runners, CLI scanners, and webhooks</CardDescription>
              </div>
              <button
                onClick={handleGenerateKey}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Generate New Token
              </button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {apiKeys.map((k) => (
                  <div key={k.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white">{k.name}</span>
                        <Badge variant="default" size="xs">{k.scope}</Badge>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 font-mono">
                        <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-700 dark:text-slate-300 font-bold">
                          {k.prefix}
                        </span>
                        <span>Created: {k.created}</span>
                        <span>•</span>
                        <span>Last Used: {k.lastUsed}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCopyKey(k.id, k.prefix)}
                        className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                        title="Copy Token"
                      >
                        {copiedKey === k.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => handleDeleteKey(k.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                        title="Revoke Token"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: APPEARANCE & THEME (Dark Mode selector) */}
      {activeTab === 'appearance' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Interface Appearance & Color Scheme</CardTitle>
                <CardDescription>Select your preferred visual mode for SecureBuild</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                {/* Light Theme Option Card */}
                <div
                  onClick={() => setTheme('light')}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    theme === 'light'
                      ? 'border-blue-600 bg-blue-50/30 dark:bg-slate-800'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sun className="w-5 h-5 text-amber-500" />
                      <span className="font-bold text-xs text-slate-900 dark:text-white">Light Mode</span>
                    </div>
                    {theme === 'light' && <Check className="w-4 h-4 text-blue-600" />}
                  </div>
                  <div className="h-20 bg-slate-100 rounded-lg p-2 border border-slate-200 flex flex-col justify-between">
                    <div className="w-16 h-2 bg-blue-500 rounded" />
                    <div className="space-y-1">
                      <div className="w-full h-2 bg-white rounded shadow-2xs" />
                      <div className="w-3/4 h-2 bg-slate-200 rounded" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">Crisp daylight contrast with soft off-white canvas.</p>
                </div>

                {/* Dark Theme Option Card */}
                <div
                  onClick={() => setTheme('dark')}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    theme === 'dark'
                      ? 'border-blue-600 bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Moon className="w-5 h-5 text-blue-400" />
                      <span className="font-bold text-xs text-slate-900 dark:text-white">Dark Mode</span>
                    </div>
                    {theme === 'dark' && <Check className="w-4 h-4 text-blue-600" />}
                  </div>
                  <div className="h-20 bg-[#090D16] rounded-lg p-2 border border-slate-800 flex flex-col justify-between">
                    <div className="w-16 h-2 bg-blue-500 rounded" />
                    <div className="space-y-1">
                      <div className="w-full h-2 bg-slate-800 rounded" />
                      <div className="w-3/4 h-2 bg-slate-900 rounded" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">Low-light SecOps dark aesthetic with high-contrast data pills.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 5: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Real-Time Security Event Dispatchers</CardTitle>
              <CardDescription>Configure which events trigger emergency triage alerts</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Critical CVE Correlation Disclosures</p>
                <p className="text-slate-500 text-[11px]">Instant alert when a CVSS &ge; 9.0 vulnerability matches a running container</p>
              </div>
              <input type="checkbox" defaultChecked className="rounded border-slate-300 text-blue-600 w-4 h-4" />
            </div>

            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">CI/CD Admission Gate Failures</p>
                <p className="text-slate-500 text-[11px]">Notify team leads when OPA policies block a build</p>
              </div>
              <input type="checkbox" defaultChecked className="rounded border-slate-300 text-blue-600 w-4 h-4" />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Daily SBOM Drift Digest</p>
                <p className="text-slate-500 text-[11px]">Summary email of newly indexed dependencies and license risks</p>
              </div>
              <input type="checkbox" className="rounded border-slate-300 text-blue-600 w-4 h-4" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
