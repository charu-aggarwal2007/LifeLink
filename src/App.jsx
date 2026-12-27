import React, { useEffect, useState, useCallback } from 'react';
import { ToastProvider, useToast } from './components/ui/Toast.jsx';
import { AuthModal } from './components/auth/AuthModal.jsx';
import { EmergencyHubModal } from './components/shared/EmergencyHubModal.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { DashboardOverview } from './pages/DashboardOverview.jsx';
import { FindBloodPage } from './pages/FindBloodPage.jsx';
import { InventoryPage } from './pages/InventoryPage.jsx';
import { BloodRequestsPage } from './pages/BloodRequestsPage.jsx';
import { DonorsPage } from './pages/DonorsPage.jsx';
import { NearbyBloodBanksPage } from './pages/NearbyBloodBanksPage.jsx';
import { DonationHistoryPage } from './pages/DonationHistoryPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { api, getToken, setToken } from './lib/api.js';

function LifeLinkRoot() {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [surface, setSurface] = useState('landing'); // landing | app
  const [activeTab, setActiveTab] = useState('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [findPresetGroup, setFindPresetGroup] = useState('ALL');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [emergencyPreset, setEmergencyPreset] = useState(false);

  const [authModal, setAuthModal] = useState({ open: false, mode: 'login', role: 'donor' });
  const [emergencyHub, setEmergencyHub] = useState({ open: false, tab: 'ambulance' });
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!getToken()) return;
    try {
      const data = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (user) loadNotifications();
  }, [user, activeTab, loadNotifications]);

  function openAuth(mode = 'login', role = 'donor') {
    setAuthModal({ open: true, mode, role });
  }

  function handleAuthSuccess(loggedInUser) {
    setUser(loggedInUser);
    setSurface('app');
    setActiveTab(loggedInUser.role === 'admin' ? 'admin' : 'overview');
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    setSurface('landing');
    toast.info('Signed out', 'You have been signed out safely.');
  }

  function handleSearchBlood(bg) {
    if (typeof bg === 'string') setFindPresetGroup(bg);
    else setFindPresetGroup('ALL');
    setSurface('app');
    setActiveTab('find');
  }

  function handleOpenWizard(isEmergency = false) {
    setEmergencyPreset(isEmergency);
    setWizardOpen(true);
    setSurface('app');
    setActiveTab('requests');
  }

  async function markRead(id) {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  }

  async function markAllRead() {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      toast.success('All caught up', 'All notifications marked as read.');
    } catch {
      // ignore
    }
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-[3px] border-crimson-200 border-t-crimson-600 rounded-full animate-spin" />
          <div className="text-sm font-semibold text-ink-muted">Loading LifeLink…</div>
        </div>
      </div>
    );
  }

  // Allow public access to Find Blood / Blood Requests / Map even before sign-in inside the clean shell,
  // while prompting sign-in for protected personal tabs.
  const isProtectedTab = ['overview', 'history', 'notifications', 'settings', 'admin'].includes(activeTab);

  return (
    <>
      {surface === 'landing' ? (
        <LandingPage
          user={user}
          onOpenAuth={openAuth}
          onEnterApp={(tab = 'overview') => {
            setSurface('app');
            setActiveTab(tab);
          }}
          onSearchBlood={handleSearchBlood}
          onEmergencyRequest={() => handleOpenWizard(true)}
          onOpenEmergencyHub={(tab = 'ambulance') => setEmergencyHub({ open: true, tab })}
        />
      ) : (
        <AppShell
          user={
            user || {
              name: 'Guest Visitor',
              email: 'Sign in for full access',
              role: 'patient',
              is_verified: false,
            }
          }
          activeTab={activeTab}
          setActiveTab={(tab) => {
            if (!user && ['overview', 'history', 'notifications', 'settings', 'admin'].includes(tab)) {
              openAuth('login');
              return;
            }
            setActiveTab(tab);
          }}
          onLogout={user ? handleLogout : () => openAuth('login')}
          onGoHome={() => setSurface('landing')}
          globalSearch={globalSearch}
          setGlobalSearch={setGlobalSearch}
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkRead={markRead}
          onMarkAllRead={markAllRead}
          onEmergencyClick={() => handleOpenWizard(true)}
          onOpenAmbulance={() => setEmergencyHub({ open: true, tab: 'ambulance' })}
        >
          {!user && isProtectedTab ? (
            <div className="bg-white rounded-2xl border border-surface-border p-12 text-center max-w-lg mx-auto my-8">
              <h2 className="text-xl font-bold text-ink">Sign in to continue</h2>
              <p className="text-sm text-ink-muted mt-2">
                Access your personalized dashboard, donation certificates, and notification center.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  onClick={() => openAuth('login')}
                  className="h-10 px-5 rounded-xl bg-crimson-600 text-white text-sm font-semibold hover:bg-crimson-700"
                >
                  Sign In / Demo Access
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <DashboardOverview
                  user={user}
                  onNavigate={setActiveTab}
                  onOpenWizard={() => handleOpenWizard(true)}
                  onUserUpdate={setUser}
                />
              )}
              {activeTab === 'find' && (
                <FindBloodPage
                  user={user}
                  initialBloodGroup={findPresetGroup}
                  globalQuery={globalSearch}
                  onOpenWizard={() => handleOpenWizard(true)}
                />
              )}
              {activeTab === 'requests' && (
                <BloodRequestsPage
                  user={user}
                  openWizardInitially={wizardOpen}
                  emergencyPreset={emergencyPreset}
                  onWizardConsumed={() => setWizardOpen(false)}
                />
              )}
              {activeTab === 'donors' && <DonorsPage user={user} />}
              {activeTab === 'inventory' && <InventoryPage user={user} />}
              {activeTab === 'map' && <NearbyBloodBanksPage user={user} />}
              {activeTab === 'history' && <DonationHistoryPage user={user} />}
              {activeTab === 'notifications' && (
                <NotificationsPage
                  notifications={notifications}
                  onMarkRead={markRead}
                  onMarkAllRead={markAllRead}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'admin' && user?.role === 'admin' && <AdminPage />}
              {activeTab === 'settings' && <SettingsPage user={user} onUserUpdate={setUser} />}
            </>
          )}
        </AppShell>
      )}

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        initialRole={authModal.role}
        onClose={() => setAuthModal((m) => ({ ...m, open: false }))}
        onSuccess={handleAuthSuccess}
      />

      <EmergencyHubModal
        open={emergencyHub.open}
        initialTab={emergencyHub.tab}
        user={user}
        onClose={() => setEmergencyHub((e) => ({ ...e, open: false }))}
        onOpenBloodRequest={() => handleOpenWizard(true)}
        onFindUniversalDonor={() => handleSearchBlood('O-')}
        onOpenMap={() => {
          setSurface('app');
          setActiveTab('map');
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <LifeLinkRoot />
    </ToastProvider>
  );
}
