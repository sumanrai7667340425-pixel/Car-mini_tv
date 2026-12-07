import { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './api';
import { ActionSheets } from './components/ActionSheets';
import { AuthScreen } from './components/AuthScreen';
import { BottomNav } from './components/BottomNav';
import { HomeTab } from './components/HomeTab';
import { MyTab } from './components/MyTab';
import { ShareTab } from './components/ShareTab';
import { TeamTab } from './components/TeamTab';
import { WelcomeModal } from './components/WelcomeModal';
import type { ActiveSheet, ActiveTab, PlanItem, UserProfile } from './types';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [showWelcome, setShowWelcome] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const plansRes = await api.getPlans();
        if (mounted) setPlans(plansRes.plans);
      } catch {
        // ignore
      }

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
  }, []);

  const handleAuthSuccess = (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setActiveTab('home');
    setShowWelcome(true);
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
            alt="Green EV"
            className="w-full h-full object-contain rounded-full"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="text-sm font-semibold text-[#149e23]">Loading Green EV...</div>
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
              onOpenSheet={setActiveSheet}
              onSelectPlan={setSelectedPlan}
            />
          )}
          {activeTab === 'share' && <ShareTab user={user} onNotify={notify} />}
          {activeTab === 'team' && <TeamTab user={user} onNotify={notify} />}
          {activeTab === 'my' && (
            <MyTab user={user} onOpenSheet={setActiveSheet} onLogout={handleLogout} />
          )}

          <BottomNav
            activeTab={activeTab}
            onChangeTab={(nextTab) => {
              setActiveTab(nextTab);
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
          />

          <WelcomeModal
            open={showWelcome}
            onClose={() => setShowWelcome(false)}
            onOpenChannel={() => setActiveSheet('channel')}
          />
        </>
      )}

      <ActionSheets
        sheet={activeSheet}
        user={user}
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
