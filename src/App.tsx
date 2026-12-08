import { useCallback, useEffect, useState } from 'react';
import {
  api,
  DEFAULT_SETTINGS,
  getPendingOrder,
  getStoredToken,
  setPendingOrder,
  setStoredToken,
} from './api';
import { ActionSheets } from './components/ActionSheets';
import { AdminPanel } from './components/AdminPanel';
import { AuthScreen } from './components/AuthScreen';
import { BottomNav } from './components/BottomNav';
import { HomeTab } from './components/HomeTab';
import { MyTab } from './components/MyTab';
import { ShareTab } from './components/ShareTab';
import { TeamTab } from './components/TeamTab';
import { WelcomeModal } from './components/WelcomeModal';
import type { ActiveSheet, ActiveTab, PlanItem, SiteSettings, UserProfile } from './types';

function checkIsAdminRoute(): boolean {
  const p = window.location.pathname.toLowerCase();
  const h = window.location.hash.toLowerCase();
  return p === '/admin' || p.startsWith('/admin/') || h === '#admin';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminRoute);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [showWelcome, setShowWelcome] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanItem | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  const handleClaimPlan = useCallback(
    async (purchaseId: string) => {
      setClaimingId(purchaseId);
      try {
        const res = await api.claimPlan(purchaseId);
        setUser(res.user);
        notify(
          `₹${res.claimedAmount.toLocaleString('en-IN')} claimed! (Day ${res.daysClaimed}/${res.totalDays})`
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to claim daily income right now.');
      } finally {
        setClaimingId(null);
      }
    },
    [notify]
  );

  const refreshUser = useCallback(async () => {
    try {
      const meRes = await api.getMe();
      setUser(meRes.user);
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(checkIsAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadPublicConfig = useCallback(async () => {
    try {
      const cfg = await api.getConfig();
      if (cfg.plans) setPlans(cfg.plans);
      if (cfg.settings) setSettings(cfg.settings);
    } catch {
      try {
        const plansRes = await api.getPlans();
        setPlans(plansRes.plans);
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      await loadPublicConfig();

      const token = getStoredToken();
      if (token) {
        try {
          const meRes = await api.getMe();
          if (mounted) {
            setUser(meRes.user);
            setShowWelcome(true);
          }
        } catch {
          setStoredToken(null);
        }
      }
      if (mounted) setBootstrapping(false);
    }
    init();
    return () => {
      mounted = false;
    };
  }, [loadPublicConfig]);

  // Automatic WatchPays payment & payout status polling
  const verifyPendingPayment = useCallback(async () => {
    if (!user) return;

    const pending = getPendingOrder();
    if (pending && pending.userId === user.id) {
      try {
        const statusRes = await api.checkWatchPaysStatus(pending.merchant_order_no);
        if (statusRes.credited || statusRes.status === 'success') {
          setPendingOrder(null);
          if (statusRes.user) {
            setUser(statusRes.user);
          } else {
            const creditedRes = await api.deposit(
              Number(statusRes.amount || pending.amount),
              statusRes.order_no || pending.order_no || pending.merchant_order_no
            );
            setUser(creditedRes.user);
          }
          setActiveSheet((cur) => (cur === 'recharge' ? null : cur));
          notify(`₹${Number(statusRes.amount || pending.amount).toLocaleString('en-IN')} credited automatically!`);
        }
      } catch {
        // keep polling quietly
      }
    }

    // Check any processing WatchPays payouts
    const pendingPayouts = user.transactions.filter(
      (t) => t.type === 'withdraw' && t.status === 'Processing' && t.id.startsWith('WD_')
    );
    for (const tx of pendingPayouts.slice(0, 3)) {
      try {
        const pStatus = await api.checkPayoutStatus(tx.id);
        if (pStatus.status === 'SUCCESS' || pStatus.status === 'FAILED') {
          if (pStatus.user) setUser(pStatus.user);
          notify(
            pStatus.status === 'SUCCESS'
              ? `Withdrawal ₹${Math.abs(tx.amount).toLocaleString('en-IN')} completed!`
              : `Withdrawal ₹${Math.abs(tx.amount).toLocaleString('en-IN')} failed and was refunded.`
          );
          break;
        }
      } catch {
        // keep polling quietly
      }
    }
  }, [user, notify]);

  useEffect(() => {
    if (!user || isAdminRoute) return;

    verifyPendingPayment();
    const interval = window.setInterval(verifyPendingPayment, 5000);
    const onFocus = () => verifyPendingPayment();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') verifyPendingPayment();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user, isAdminRoute, verifyPendingPayment]);

  const handleExitAdmin = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    loadPublicConfig();
  };

  if (isAdminRoute) {
    return <AdminPanel onExitAdmin={handleExitAdmin} onConfigChanged={loadPublicConfig} />;
  }

  const handleAuthSuccess = (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setActiveTab('home');
    if (settings.showWelcomePopup) {
      setShowWelcome(true);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setActiveSheet(null);
    setSelectedPlan(null);
    setShowWelcome(false);
    setActiveTab('home');
    notify('Logged out successfully');
  };

  if (bootstrapping) {
    return (
      <div className="min-h-dvh w-full max-w-[460px] mx-auto bg-white flex flex-col items-center justify-center gap-3 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-white shadow-md p-2 flex items-center justify-center">
          <img
            src="/images/green-ev-logo.png"
            alt={settings.siteName}
            className="w-full h-full object-contain rounded-full"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="text-sm font-semibold text-[#149e23]">Loading {settings.siteName}...</div>
      </div>
    );
  }

  if (settings.maintenanceMode) {
    return (
      <div className="min-h-dvh w-full max-w-[460px] mx-auto bg-white flex flex-col items-center justify-center p-6 text-center gap-3 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-[#eaf8ea] p-2 flex items-center justify-center">
          <img
            src="/images/green-ev-logo.png"
            alt={settings.siteName}
            className="w-full h-full object-contain rounded-full"
            referrerPolicy="no-referrer"
          />
        </div>
        <h1 className="text-lg font-extrabold text-[#111827]">Scheduled Maintenance</h1>
        <p className="text-sm text-[#6b7280]">
          {settings.siteName} is currently undergoing maintenance. Please check back shortly.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full max-w-[460px] mx-auto bg-[#f3f7f4] relative shadow-[0_0_40px_rgba(0,0,0,0.07)] overflow-x-clip">
      {!user ? (
        <AuthScreen
          onAuthSuccess={handleAuthSuccess}
          onOpenTerms={() => setActiveSheet('terms')}
        />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeTab
              plans={plans}
              user={user}
              claimingId={claimingId}
              onOpenSheet={setActiveSheet}
              onSelectPlan={setSelectedPlan}
              onClaimPlan={handleClaimPlan}
            />
          )}
          {activeTab === 'share' && (
            <ShareTab
              user={user}
              commissionPercent={settings.teamCommissionPercent}
              onNotify={notify}
            />
          )}
          {activeTab === 'team' && (
            <TeamTab
              user={user}
              commissionPercent={settings.teamCommissionPercent}
              onUserUpdated={setUser}
              onRefresh={refreshUser}
              onNotify={notify}
            />
          )}
          {activeTab === 'my' && (
            <MyTab user={user} onOpenSheet={setActiveSheet} onLogout={handleLogout} />
          )}

          <BottomNav
            activeTab={activeTab}
            onChangeTab={(nextTab) => {
              setActiveTab(nextTab);
              if (nextTab === 'team' || nextTab === 'my') {
                refreshUser();
              }
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
          />

          <WelcomeModal
            open={showWelcome && settings.showWelcomePopup}
            settings={settings}
            onClose={() => setShowWelcome(false)}
            onOpenChannel={() => setActiveSheet('channel')}
          />
        </>
      )}

      <ActionSheets
        sheet={activeSheet}
        user={user}
        settings={settings}
        selectedPlan={selectedPlan}
        onClose={() => setActiveSheet(null)}
        onClosePlan={() => setSelectedPlan(null)}
        onSwitchSheet={(next) => setActiveSheet(next)}
        onUserUpdated={setUser}
        onNotify={notify}
      />

      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-[380px] w-[calc(100%-2rem)] pointer-events-none flex justify-center">
          <div className="bg-[#111827]/92 text-white text-[13px] font-semibold px-4 py-2.5 rounded-2xl shadow-lg text-center">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
