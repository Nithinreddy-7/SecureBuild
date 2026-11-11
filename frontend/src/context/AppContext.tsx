'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { api } from '@/lib/api';

export type Theme = 'light' | 'dark';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  avatar: string;
  twoFactorEnabled: boolean;
  apiKeyCount?: number;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: 'critical' | 'scan' | 'pipeline' | 'gate' | 'system';
  timestamp: string;
  read: boolean;
  link?: string;
}

interface AppContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  user: UserProfile | null;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  login: (email: string, password?: string) => Promise<void>;
  socialLogin: (provider: 'google' | 'github', email: string, name: string, avatar?: string) => Promise<void>;
  register: (email: string, name: string, password: string, role?: string) => Promise<void>;
  logout: () => void;
  updateUser: (data: Partial<UserProfile>) => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  activeWorkspace: string;
  setActiveWorkspace: (ws: string) => void;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  markAllNotificationsAsRead: () => void;
  dismissNotification: (id: string) => void;
  showToast: (message: string, type?: ToastType) => void;
}

const initialNotifications: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Admission Gate Triggered',
    message: 'Pipeline build blocked for payment-gateway due to CVE-2024-1597 (CVSS 9.8 Critical).',
    category: 'gate',
    timestamp: '12m ago',
    read: false,
    link: '/pipelines'
  },
  {
    id: 'notif-2',
    title: 'Advisory Intelligence Sync',
    message: 'Google OSV.dev & NIST NVD database synchronization completed: 1,420 advisories processed.',
    category: 'system',
    timestamp: '42m ago',
    read: false,
    link: '/monitoring'
  },
  {
    id: 'notif-3',
    title: 'Remediation Pending Approval',
    message: 'Automated package upgrade proposed for express@4.17.1 -> 4.19.2 in user-portal.',
    category: 'critical',
    timestamp: '2h ago',
    read: true,
    link: '/remediation'
  }
];

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('dark');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState('Acme Production (AWS US-East)');
  const [notifications, setNotifications] = useState<AppNotification[]>(initialNotifications);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const applyTheme = useCallback((t: Theme) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (t === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  // Initialize theme and restore user profile from local token or backend
  useEffect(() => {
    // 1. Theme restoration
    const savedTheme = localStorage.getItem('securebuild_theme') as Theme | null;
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setThemeState(savedTheme);
      applyTheme(savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setThemeState('dark');
      applyTheme('dark');
    } else {
      setThemeState('dark');
      applyTheme('dark');
    }

    // 2. Sidebar restoration
    const savedSidebar = localStorage.getItem('securebuild_sidebar_collapsed');
    if (savedSidebar === 'true') {
      setSidebarCollapsed(true);
    }

    // 3. User session restoration
    const token = localStorage.getItem('securebuild_token');
    const cachedUser = localStorage.getItem('securebuild_user');

    if (token && cachedUser) {
      try {
        const parsed = JSON.parse(cachedUser);
        if (parsed && parsed.email) {
          setUser(parsed);
          setIsAuthenticated(true);
          // Set loading to false immediately so authenticated views render with zero delay
          setIsAuthLoading(false);
        }
      } catch {
        // Corrupted cache
      }

      // Verify token with backend asynchronously in background
      api.getMe()
        .then(profile => {
          if (profile && profile.email) {
            const syncedUser: UserProfile = {
              id: profile.id,
              name: profile.name,
              email: profile.email,
              role: profile.role || 'owner',
              organization: profile.organization || 'Acme Global Infrastructure',
              avatar: profile.avatar || 'US',
              twoFactorEnabled: profile.two_factor_enabled ?? true,
              apiKeyCount: profile.apiKeyCount ?? 3,
            };
            setUser(syncedUser);
            setIsAuthenticated(true);
            localStorage.setItem('securebuild_user', JSON.stringify(syncedUser));
          } else {
            // Token rejected / 401
            setUser(null);
            setIsAuthenticated(false);
            localStorage.removeItem('securebuild_token');
            localStorage.removeItem('securebuild_user');
          }
        })
        .catch(() => {
          // If offline and we had cached user, keep the cached user session
        })
        .finally(() => {
          setIsAuthLoading(false);
        });
    } else {
      setUser(null);
      setIsAuthenticated(false);
      setIsAuthLoading(false);
    }

    // 4. Multi-tab synchronization: keep login/logout state synchronized across tabs
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'securebuild_token' || e.key === 'securebuild_user') {
        const curToken = localStorage.getItem('securebuild_token');
        const curUser = localStorage.getItem('securebuild_user');
        if (curToken && curUser) {
          try {
            setUser(JSON.parse(curUser));
            setIsAuthenticated(true);
          } catch {}
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [applyTheme]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem('securebuild_theme', newTheme);
    applyTheme(newTheme);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('securebuild_sidebar_collapsed', String(next));
      return next;
    });
  };

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToast({ id, message, type });
    setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const login = async (email: string, password = 'admin123456') => {
    try {
      const res = await api.login(email, password);
      if (res && res.user) {
        const profile: UserProfile = {
          id: res.user.id,
          name: res.user.name,
          email: res.user.email,
          role: res.user.role || 'security_engineer',
          organization: res.user.organization || 'Acme Global Infrastructure',
          avatar: res.user.avatar || 'US',
          twoFactorEnabled: res.user.two_factor_enabled ?? true,
        };
        setUser(profile);
        setIsAuthenticated(true);
        localStorage.setItem('securebuild_user', JSON.stringify(profile));
        showToast(`Welcome back, ${profile.name}!`, 'success');
        return;
      }
    } catch (err: any) {
      if (err.status) {
        showToast(err.message || 'Invalid credentials', 'error');
        throw err;
      }
      // Local fallback only if offline / backend unreachable
      const initials = email.split('@')[0].replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase() || 'US';
      const name = email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      const fallbackUser: UserProfile = {
        id: `usr_${Date.now().toString(36)}`,
        name,
        email,
        role: 'owner',
        organization: 'Acme Global Infrastructure',
        avatar: initials,
        twoFactorEnabled: true,
      };
      const token = `sb_token_${btoa(email)}_${Date.now()}`;
      localStorage.setItem('securebuild_token', token);
      localStorage.setItem('securebuild_user', JSON.stringify(fallbackUser));
      setUser(fallbackUser);
      setIsAuthenticated(true);
      showToast(`Welcome, ${name}! (Offline mode)`, 'info');
    }
  };

  const socialLogin = async (provider: 'google' | 'github', email: string, name: string, avatar?: string) => {
    try {
      const res = await api.socialLogin(provider, email, name, avatar);
      if (res && res.user) {
        const profile: UserProfile = {
          id: res.user.id,
          name: res.user.name,
          email: res.user.email,
          role: res.user.role || 'owner',
          organization: res.user.organization || 'Acme Global Infrastructure',
          avatar: res.user.avatar || 'US',
          twoFactorEnabled: res.user.two_factor_enabled ?? true,
        };
        setUser(profile);
        setIsAuthenticated(true);
        localStorage.setItem('securebuild_user', JSON.stringify(profile));
        showToast(`Welcome, ${profile.name}! Signed in with ${provider === 'google' ? 'Google' : 'GitHub'}.`, 'success');
      }
    } catch (err: any) {
      showToast('Authentication failed. Please try again.', 'error');
      throw err;
    }
  };

  const register = async (email: string, name: string, password: string, role = 'developer') => {
    try {
      const res = await api.register(email, name, password, role);
      if (res && res.user) {
        const profile: UserProfile = {
          id: res.user.id,
          name: res.user.name,
          email: res.user.email,
          role: res.user.role || role,
          organization: res.user.organization || 'Acme Global Infrastructure',
          avatar: res.user.avatar || 'US',
          twoFactorEnabled: res.user.two_factor_enabled ?? true,
        };
        setUser(profile);
        setIsAuthenticated(true);
        localStorage.setItem('securebuild_user', JSON.stringify(profile));
        showToast(`Welcome to SecureBuild, ${profile.name}!`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Registration failed', 'error');
      throw err;
    }
  };

  const logout = () => {
    api.logout().catch(() => {});
    setUser(null);
    setIsAuthenticated(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('securebuild_token');
      localStorage.removeItem('securebuild_user');
    }
    showToast('Signed out of SecureBuild session.', 'info');
  };

  const updateUser = (data: Partial<UserProfile>) => {
    if (user) {
      const updated = { ...user, ...data };
      setUser(updated);
      if (typeof window !== 'undefined') {
        localStorage.setItem('securebuild_user', JSON.stringify(updated));
      }
      showToast('Profile preferences updated.', 'success');
    }
  };

  const markAllNotificationsAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    showToast('All notifications marked as read', 'info');
  };

  const dismissNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Keyboard shortcut for Command Palette (⌘K or Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
      if (e.key === 'Escape' && isCommandPaletteOpen) {
        setIsCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCommandPaletteOpen]);

  const unreadNotificationCount = notifications.filter(n => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        user,
        isAuthenticated,
        isAuthLoading,
        login,
        socialLogin,
        register,
        logout,
        updateUser,
        isCommandPaletteOpen,
        setIsCommandPaletteOpen,
        sidebarCollapsed,
        toggleSidebar,
        activeWorkspace,
        setActiveWorkspace,
        notifications,
        unreadNotificationCount,
        markAllNotificationsAsRead,
        dismissNotification,
        showToast,
      }}
    >
      {children}

      {/* Global Toast Notification System */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-xs font-medium backdrop-blur-md transition-all ${
              toast.type === 'success'
                ? 'bg-emerald-950/95 text-emerald-200 border-emerald-800/80 shadow-emerald-950/30'
                : toast.type === 'error'
                ? 'bg-rose-950/95 text-rose-200 border-rose-800/80 shadow-rose-950/30'
                : toast.type === 'warning'
                ? 'bg-amber-950/95 text-amber-200 border-amber-800/80 shadow-amber-950/30'
                : 'bg-slate-900/95 text-slate-100 border-slate-700/80 shadow-slate-950/30'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-cyan-400 shrink-0" />}
            <span className="leading-tight">{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-2 text-slate-400 hover:text-white transition-colors p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
