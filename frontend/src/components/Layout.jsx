import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BugPlay,
  ListChecks,
  BrainCircuit,
  CopyCheck,
  Users,
  BookOpen,
  BarChart3,
  FolderKanban,
  Bell,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/client';

const NAV_ITEMS = [
  { to: '/', label: 'Main Dashboard', icon: LayoutDashboard, roles: ['Admin', 'Developer', 'Tester', 'Project Manager'] },
  { to: '/report-bug', label: 'Report Bug', icon: BugPlay, roles: ['Admin', 'Tester', 'Project Manager', 'Developer'] },
  { to: '/bugs', label: 'Bug Management', icon: ListChecks, roles: ['Admin', 'Developer', 'Tester', 'Project Manager'] },
  { to: '/ai-analysis', label: 'AI Bug Analysis', icon: BrainCircuit, roles: ['Admin', 'Developer', 'Tester', 'Project Manager'] },
  { to: '/duplicates', label: 'Duplicate Detection', icon: CopyCheck, roles: ['Admin', 'Developer', 'Tester', 'Project Manager'] },
  { to: '/developers', label: 'Developer Workload', icon: Users, roles: ['Admin', 'Project Manager', 'Developer'] },
  { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen, roles: ['Admin', 'Developer', 'Tester', 'Project Manager'] },
  { to: '/analytics', label: 'Bug Analytics', icon: BarChart3, roles: ['Admin', 'Project Manager', 'Developer', 'Tester'] },
  { to: '/projects', label: 'Project Management', icon: FolderKanban, roles: ['Admin', 'Project Manager', 'Developer', 'Tester'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['Admin', 'Developer', 'Tester', 'Project Manager'] },
  { to: '/admin', label: 'Admin & Settings', icon: ShieldCheck, roles: ['Admin'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [quickSearch, setQuickSearch] = useState('');

  useEffect(() => {
    let active = true;
    const fetchUnread = () => {
      api
        .get('/api/notifications?unread_only=true')
        .then((res) => {
          if (active) setUnreadCount(res.data.length);
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 25000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const visibleLinks = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (quickSearch.trim()) {
      navigate(`/bugs?search=${encodeURIComponent(quickSearch.trim())}`);
      setQuickSearch('');
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Blue SaaS Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-navy-800 dark:bg-navy-900 text-slate-100 flex flex-col border-r border-navy-700/80 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-900/50">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-sm tracking-tight text-white">BugSense AI</p>
              <p className="text-[11px] text-blue-200/80">Intelligent Bug Suite</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-300 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.to === '/notifications' && unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-red-500 text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 bg-navy-900/60">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-blue-300 truncate">{user?.role}</p>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Navbar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-lg">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search bug ID, title, or stacktrace..."
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:bg-white dark:focus:bg-slate-950 outline-none transition"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
              {user?.role} Workspace
            </span>
            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Toggle light/dark mode"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
