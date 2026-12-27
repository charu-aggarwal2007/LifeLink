import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Search,
  Droplets,
  Users,
  Database,
  MapPin,
  Award,
  Bell,
  Settings,
  ShieldAlert,
  Menu,
  X,
  LogOut,
  Plus,
  CheckCheck,
  ShieldCheck,
  Home,
  Ambulance,
  PhoneCall,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Logo } from '../ui/Logo.jsx';
import { Button, Badge } from '../ui/Primitives.jsx';
import { cn, initials, timeAgo } from '../../lib/utils.js';

export function AppShell({
  user,
  activeTab,
  setActiveTab,
  onLogout,
  onGoHome,
  globalSearch,
  setGlobalSearch,
  notifications = [],
  unreadCount = 0,
  onMarkAllRead,
  onMarkRead,
  onEmergencyClick,
  onOpenAmbulance,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'find', label: 'Find Blood', icon: Search },
    { id: 'requests', label: 'Blood Requests', icon: Droplets },
    { id: 'donors', label: 'Donors', icon: Users },
    { id: 'inventory', label: 'Blood Inventory', icon: Database },
    { id: 'map', label: 'Nearby Blood Banks', icon: MapPin },
    { id: 'history', label: 'Donation History', icon: Award },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    ...(user?.role === 'admin' ? [{ id: 'admin', label: 'Admin Console', icon: ShieldAlert }] : []),
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const mobileNav = [
    { id: 'overview', label: 'Home', icon: LayoutDashboard },
    { id: 'find', label: 'Find', icon: Search },
    { id: 'requests', label: 'Requests', icon: Droplets },
    { id: 'inventory', label: 'Stock', icon: Database },
    { id: user?.role === 'admin' ? 'admin' : 'map', label: user?.role === 'admin' ? 'Admin' : 'Map', icon: user?.role === 'admin' ? ShieldAlert : MapPin },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-surface-border">
      <div className="h-16 px-5 flex items-center justify-between border-b border-surface-border shrink-0">
        <button onClick={onGoHome} className="focus:outline-none">
          <Logo size="sm" />
        </button>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-ink-muted hover:bg-surface-muted"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
              className={cn(
                'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-all',
                active
                  ? 'bg-crimson-50 text-crimson-700 font-semibold'
                  : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] shrink-0',
                    active ? 'text-crimson-600' : 'text-ink-subtle'
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-crimson-600 text-white min-w-[18px] text-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-surface-border shrink-0 space-y-2.5">
        <div className="rounded-xl bg-crimson-50/80 border border-crimson-200/70 p-3">
          <div className="text-xs font-bold text-crimson-800 flex items-center gap-1.5">
            <Ambulance className="w-3.5 h-3.5 text-crimson-600" /> Emergency Help
          </div>
          <p className="text-[11px] text-crimson-700/90 mt-0.5 leading-snug">
            Call ambulance (108/112) or broadcast urgent blood requests.
          </p>
          <div className="grid grid-cols-1 gap-1.5 mt-2.5">
            <Button
              size="xs"
              className="w-full"
              icon={PhoneCall}
              onClick={() => {
                setSidebarOpen(false);
                onOpenAmbulance?.();
              }}
            >
              Call Ambulance
            </Button>
            <Button
              size="xs"
              variant="secondary"
              className="w-full bg-white border-crimson-200 text-crimson-700 hover:bg-crimson-50"
              icon={Plus}
              onClick={() => {
                setSidebarOpen(false);
                onEmergencyClick?.();
              }}
            >
              Blood Request
            </Button>
          </div>
        </div>

        <button
          onClick={onGoHome}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink transition-colors"
        >
          <Home className="w-4 h-4 text-ink-subtle" /> Back to Public Site
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Tablet / Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="absolute inset-0 bg-ink/40"
            />
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-[260px] max-w-[82vw] h-full"
            >
              {SidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-surface-border px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-ink-secondary hover:bg-surface-muted"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative max-w-sm w-full hidden sm:block">
              <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    setActiveTab('find');
                  }
                }}
                placeholder="Search blood group, city, or hospital..."
                className="w-full h-9 pl-10 pr-3 rounded-xl bg-surface border border-surface-border text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:bg-white focus:border-crimson-600 transition-all"
              />
            </div>

            <div className="sm:hidden">
              <Logo size="sm" />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Button
              size="sm"
              icon={Ambulance}
              onClick={onOpenAmbulance}
              className="hidden sm:inline-flex"
            >
              Emergency
            </Button>
            <Button
              size="sm"
              variant="soft"
              icon={Plus}
              onClick={onEmergencyClick}
              className="hidden xl:inline-flex"
            >
              Request Blood
            </Button>

            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-xl border border-surface-border bg-white hover:bg-surface-muted flex items-center justify-center text-ink-secondary transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-crimson-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-[330px] max-w-[90vw] bg-white rounded-2xl border border-surface-border shadow-modal overflow-hidden z-40"
                  >
                    <div className="flex items-center justify-between px-4 py-3 border-b border-surface-border">
                      <span className="text-sm font-bold text-ink">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={onMarkAllRead}
                          className="text-xs font-semibold text-crimson-600 hover:text-crimson-700 inline-flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-surface-border">
                      {notifications.slice(0, 6).length === 0 ? (
                        <div className="p-6 text-center text-xs text-ink-muted">No notifications yet.</div>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            onClick={() => {
                              onMarkRead?.(n.id);
                              if (n.link_tab) setActiveTab(n.link_tab);
                              setNotifOpen(false);
                            }}
                            className={cn(
                              'w-full text-left px-4 py-3 hover:bg-surface transition-colors flex gap-2.5',
                              !n.is_read && 'bg-crimson-50/40'
                            )}
                          >
                            <span
                              className={cn(
                                'w-2 h-2 rounded-full mt-1.5 shrink-0',
                                n.category === 'emergency'
                                  ? 'bg-crimson-600'
                                  : n.category === 'inventory'
                                    ? 'bg-amber-500'
                                    : n.category === 'donation'
                                      ? 'bg-sage-600'
                                      : 'bg-blue-500'
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-ink line-clamp-1">{n.title}</div>
                              <div className="text-[11px] text-ink-muted line-clamp-2 mt-0.5">{n.message}</div>
                              <div className="text-[10px] text-ink-subtle mt-1">{timeAgo(n.created_at)}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setActiveTab('notifications');
                        setNotifOpen(false);
                      }}
                      className="w-full py-2.5 text-center text-xs font-semibold text-crimson-600 hover:bg-surface border-t border-surface-border"
                    >
                      View all notifications
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-crimson-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {initials(user?.name || 'BC')}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-[13px] font-semibold text-ink flex items-center gap-1">
                    <span className="max-w-[120px] truncate">{user?.name}</span>
                    {user?.is_verified && <ShieldCheck className="w-3.5 h-3.5 text-sage-600" />}
                  </div>
                  <div className="text-[11px] text-ink-muted capitalize">
                    {user?.role} {user?.blood_group ? `• ${user.blood_group}` : ''}
                  </div>
                </div>
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-surface-border shadow-modal p-1.5 z-40"
                  >
                    <div className="px-3 py-2 border-b border-surface-border mb-1">
                      <div className="text-xs font-bold text-ink truncate">{user?.name}</div>
                      <div className="text-[11px] text-ink-muted truncate">{user?.email}</div>
                      <Badge className="mt-1.5 bg-crimson-50 text-crimson-700 border-crimson-100 capitalize text-[10px]">
                        {user?.role}
                      </Badge>
                    </div>
                    <button
                      onClick={() => {
                        setActiveTab('settings');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink"
                    >
                      <Settings className="w-4 h-4" /> Profile & Settings
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('history');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink"
                    >
                      <Award className="w-4 h-4" /> Certificates & History
                    </button>
                    <button
                      onClick={onLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-crimson-600 hover:bg-crimson-50 mt-0.5"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-surface-border flex items-center justify-around px-1">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-[56px]',
                active ? 'text-crimson-600' : 'text-ink-muted'
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
