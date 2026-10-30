'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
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
  login: (email: string, password?: string) => Promise<void>;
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

const defaultUser: UserProfile = {
  id: 'usr_01j7sb89',
  name: 'Alex Rivera',
  email: 'alex.rivera@securebuild.io',
  role: 'owner',
  organization: 'Acme Global Infrastructure',
  avatar: 'AR',
  twoFactorEnabled: true,
  apiKeyCount: 3,
};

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
  const [user, setUser] = useState<UserProfile | null>(defaultUser);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState('Acme Production (AWS US-East)');
  const [notifications, setNotifications] = useState<AppNotification[]>(initialNotifications);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Initialize theme and restore user profile from backend or local token
  useEffect(() => {
    const savedTheme = localStorage.getItem('securebuild_theme') as Theme | null;
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setThemeState(savedTheme);
      applyTheme(savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setThemeState('dark');
      applyTheme('dark');
    } else {
      setThemeState('dark'); // Default to enterprise dark mode
      applyTheme('dark');
    }

    const savedSidebar = localStorage.getItem('securebuild_sidebar_collapsed');
    if (savedSidebar === 'true') {
      setSidebarCollapsed(true);
    }

    // Try fetching authentic profile from API
    api.getMe()
      .then(profile => {
        if (profile && profile.email) {
          setUser({
            id: profile.id,
            name: profile.name,
            email: profile.email,
            role: profile.role,
            organization: profile.organization || 'Acme Global Infrastructure',
            avatar: profile.avatar || 'AR',
            twoFactorEnabled: profile.two_factor_enabled ?? true,
          });
          setIsAuthenticated(true);
        }
      })
      .catch(() => {
        // Keep default user in offline mode
      });
  }, []);

  const applyTheme = (t: Theme) => {
    const root = document.documentElement;
    if (t === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  };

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

  const login = async (email: string, password = 'admin123456') => {
    try {
      const res = await api.login(email, password);
      if (res && res.user) {
        setUser(res.user);
        setIsAuthenticated(true);
        showToast(`Welcome back, ${res.user.name}!`, 'success');
        return;
      }
    } catch {
      // Fallback local session if backend error
    }
    const newUser: UserProfile = {
      ...defaultUser,
      email: email || defaultUser.email,
      name: email.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'SecOps Admin',
      avatar: (email[0] || 'A').toUpperCase() + (email[1] || 'D').toUpperCase(),
    };
    setUser(newUser);
    setIsAuthenticated(true);
    showToast(`Welcome back, ${newUser.name}!`, 'success');
  };

  const logout = () => {
    api.logout().catch(() => {});
    setUser(null);
    setIsAuthenticated(false);
    showToast('Signed out of SecureBuild session.', 'info');
  };

  const updateUser = (data: Partial<UserProfile>) => {
    if (user) {
      setUser({ ...user, ...data });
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

  const showToast = (message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToast({ id, message, type });
    setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, 4500);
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
        login,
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
