import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  CreditCard,
  Edit3,
  Gift,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../api';
import type { AdminDashboardData, PlanItem, SiteSettings } from '../types';

interface AdminPanelProps {
  onExitAdmin: () => void;
  onConfigChanged: () => void;
}

type AdminSection = 'overview' | 'users' | 'products' | 'finance' | 'settings';

export const AdminPanel: React.FC<AdminPanelProps> = ({ onExitAdmin, onConfigChanged }) => {
  const [authenticated, setAuthenticated] = useState(Boolean(getAdminToken()));
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [section, setSection] = useState<AdminSection>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Users search & balance inputs
  const [userSearch, setUserSearch] = useState('');
  const [balanceInputs, setBalanceInputs] = useState<
    Record<string, { amount: string; field: 'withdrawableBalance' | 'rechargeBalance' }>
  >({});
  const [resetPassMap, setResetPassMap] = useState<Record<string, string>>({});

  // Product editor state
  const [editingPlan, setEditingPlan] = useState<Partial<PlanItem> | null>(null);

  // Settings editor state
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const applyDashboard = useCallback(
    (data: AdminDashboardData) => {
      setDashboard(data);
      setSettingsDraft(data.settings);
      onConfigChanged();
    },
    [onConfigChanged]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.adminDashboard();
      applyDashboard(data);
    } catch {
      setAdminToken(null);
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, [applyDashboard]);

  useEffect(() => {
    if (authenticated) {
      loadDashboard();
    }
  }, [authenticated, loadDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.adminLogin(password);
      setAdminToken(res.token);
      setAuthenticated(true);
      applyDashboard(res.dashboard);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin password.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogout = () => {
    setAdminToken(null);
    setAuthenticated(false);
    setDashboard(null);
  };

  const filteredUsers = useMemo(() => {
    if (!dashboard) return [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return dashboard.users;
    return dashboard.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.phone.includes(q) ||
        u.uid.includes(q) ||
        u.inviteCode.toLowerCase().includes(q)
    );
  }, [dashboard, userSearch]);

  const allWithdrawals = useMemo(() => {
    if (!dashboard) return [];
    const rows: Array<{
      userId: string;
      userName: string;
      userPhone: string;
      bankSummary: string;
      tx: AdminDashboardData['users'][0]['transactions'][0];
    }> = [];
    for (const u of dashboard.users) {
      for (const tx of u.transactions) {
        if (tx.type === 'withdraw') {
          const bankSummary = u.bankDetails
            ? `${u.bankDetails.holderName} · ${u.bankDetails.bankName || 'UPI'} · ${
                u.bankDetails.accountNumber || u.bankDetails.upiId
              } ${u.bankDetails.ifscCode ? `(${u.bankDetails.ifscCode})` : ''}`
            : tx.meta || 'No bank linked';
          rows.push({
            userId: u.id,
            userName: u.name,
            userPhone: u.phone,
            bankSummary,
            tx,
          });
        }
      }
    }
    return rows.sort((a, b) => new Date(b.tx.createdAt).getTime() - new Date(a.tx.createdAt).getTime());
  }, [dashboard]);

  const bonusCandidates = useMemo(() => {
    if (!dashboard) return [];
    return dashboard.users
      .filter((u) => {
        const depositedCount = u.team.members.filter((m) => m.totalRecharge > 0).length;
        return (
          u.inviteBonusStatus === 'pending' ||
          u.inviteBonusStatus === 'approved' ||
          depositedCount >= 10
        );
      })
      .sort((a, b) => {
        const rank = (s?: string) => (s === 'pending' ? 0 : s !== 'approved' ? 1 : 2);
        const depA = a.team.members.filter((m) => m.totalRecharge > 0).length;
        const depB = b.team.members.filter((m) => m.totalRecharge > 0).length;
        return rank(a.inviteBonusStatus) - rank(b.inviteBonusStatus) || depB - depA;
      });
  }, [dashboard]);

  const handleBalanceChange = async (userId: string, sign: 1 | -1) => {
    const entry = balanceInputs[userId] || { amount: '', field: 'withdrawableBalance' };
    const amt = Number(entry.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid positive amount first.');
      return;
    }
    try {
      const next = await api.adminAdjustBalance(
        userId,
        entry.field,
        amt * sign,
        sign > 0 ? 'Admin Credit' : 'Admin Debit'
      );
      applyDashboard(next);
      setBalanceInputs((prev) => ({ ...prev, [userId]: { ...entry, amount: '' } }));
      showToast(sign > 0 ? `Credited ₹${amt} successfully!` : `Deducted ₹${amt} successfully!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to adjust balance');
    }
  };

  const handleToggleBlock = async (userId: string, currentlyBlocked?: boolean) => {
    try {
      const next = await api.adminUpdateUser(userId, { blocked: !currentlyBlocked });
      applyDashboard(next);
      showToast(currentlyBlocked ? 'User unblocked!' : 'User blocked!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleResetUserPassword = async (userId: string) => {
    const nextPass = (resetPassMap[userId] || '').trim();
    if (nextPass.length < 6) {
      showToast('New password must be at least 6 characters.');
      return;
    }
    try {
      const next = await api.adminUpdateUser(userId, { newPassword: nextPass });
      applyDashboard(next);
      setResetPassMap((prev) => ({ ...prev, [userId]: '' }));
      showToast('User password updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update password');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      const next = await api.adminDeleteUser(userId);
      applyDashboard(next);
      showToast('User removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete user');
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    try {
      const next = await api.adminSavePlan(editingPlan);
      applyDashboard(next);
      setEditingPlan(null);
      showToast('Product saved & live on website!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product');
    }
  };

  const handleTogglePlanActive = async (plan: PlanItem) => {
    try {
      const next = await api.adminSavePlan({ ...plan, active: plan.active === false });
      applyDashboard(next);
      showToast(plan.active === false ? `${plan.title} enabled` : `${plan.title} hidden`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      const next = await api.adminDeletePlan(planId);
      applyDashboard(next);
      showToast('Product deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete product');
    }
  };

  const handleApproveOrder = async (merchantOrderNo: string) => {
    try {
      const next = await api.adminApproveOrder(merchantOrderNo);
      applyDashboard(next);
      showToast('Order approved & credited to user wallet!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to approve order');
    }
  };

  const handleWithdrawalAction = async (userId: string, txId: string, action: 'approve' | 'reject') => {
    try {
      const next = await api.adminHandleWithdrawal(userId, txId, action);
      applyDashboard(next);
      showToast(action === 'approve' ? 'Withdrawal marked Success!' : 'Withdrawal rejected & refunded!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleBonusAction = async (userId: string, action: 'approve' | 'reject') => {
    try {
      const next = await api.adminHandleBonus(userId, action);
      applyDashboard(next);
      showToast(
        action === 'approve'
          ? '₹5,000 Invite Bonus approved & credited to withdrawable balance!'
          : '₹5,000 Invite Bonus request rejected.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    try {
      const next = await api.adminSaveSettings({
        ...settingsDraft,
        ...(newAdminPassword.trim().length >= 4 ? { newAdminPassword: newAdminPassword.trim() } : {}),
      });
      applyDashboard(next);
      setNewAdminPassword('');
      showToast('Website settings updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  // Admin Login Gate
  if (!authenticated) {
    return (
      <div className="min-h-dvh bg-[#edf3ee] flex items-center justify-center p-4">
        <div className="w-full max-w-[400px] bg-white rounded-[28px] shadow-xl overflow-hidden border border-green-100">
          <div className="green-ev-header px-6 py-7 text-center text-white">
            <div className="w-16 h-16 rounded-full bg-white p-2 mx-auto shadow-md flex items-center justify-center">
              <img
                src="/images/green-ev-logo.png"
                alt="Green EV Admin"
                className="w-full h-full object-contain rounded-full"
                referrerPolicy="no-referrer"
              />
            </div>
            <h1 className="text-xl font-extrabold mt-3 tracking-tight">Green EV Admin Panel</h1>
            <p className="text-xs text-white/85 mt-1">Full Website &amp; Payment Control Center</p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#6b7280] uppercase tracking-wider mb-1.5">
                Admin Password
              </label>
              <div className="flex items-center bg-[#f1f5f1] rounded-2xl h-[52px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#149e23]/40">
                <Lock className="w-5 h-5 text-[#149e23] shrink-0" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  autoFocus
                  required
                  className="w-full bg-transparent text-[15px] text-[#111827] outline-none"
                />
              </div>
            </div>

            {authError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl text-center">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[50px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px]"
            >
              {loading ? 'Verifying...' : 'UNLOCK ADMIN PANEL'}
            </button>

            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full py-2 text-xs font-semibold text-[#6b7280] hover:text-[#111827] flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Website</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#f3f7f4] text-[#111827]">
      {/* Top Admin Header */}
      <header className="green-ev-header text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-6xl mx-auto px-4 h-[60px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white p-1 flex items-center justify-center shrink-0">
              <img
                src="/images/green-ev-logo.png"
                alt="Green EV"
                className="w-full h-full object-contain rounded-full"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-[16px] leading-tight truncate">
                Green EV Admin
              </h1>
              <p className="text-[11px] text-white/85 truncate">Full Control Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadDashboard}
              title="Refresh"
              className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Site</span>
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="h-9 px-3 rounded-xl bg-black/20 hover:bg-black/30 text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      {/* Section Navigation */}
      <div className="bg-white border-b border-gray-200 sticky top-[60px] z-20">
        <div className="max-w-6xl mx-auto px-3 flex items-center gap-1 overflow-x-auto no-scrollbar py-2">
          {(
            [
              { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
              { id: 'users', label: 'Users', Icon: Users },
              { id: 'products', label: 'Products', Icon: Package },
              { id: 'finance', label: 'Orders & Withdrawals', Icon: CreditCard },
              { id: 'settings', label: 'Settings', Icon: Settings },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                section === id
                  ? 'bg-[#149e23] text-white shadow-sm'
                  : 'text-[#4b5563] hover:bg-gray-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-4 pb-16 space-y-5">
        {!dashboard ? (
          <div className="bg-white rounded-2xl p-10 text-center text-sm text-[#6b7280]">
            Loading admin data...
          </div>
        ) : (
          <>
            {/* OVERVIEW */}
            {section === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">Total Users</div>
                    <div className="text-2xl font-extrabold text-[#111827] mt-1 tabular-nums">
                      {dashboard.stats.totalUsers}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">Total Recharge</div>
                    <div className="text-2xl font-extrabold text-[#149e23] mt-1 tabular-nums">
                      ₹{dashboard.stats.totalRecharge.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">User Withdrawable</div>
                    <div className="text-2xl font-extrabold text-[#111827] mt-1 tabular-nums">
                      ₹{dashboard.stats.totalWithdrawable.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">Pending Withdrawals</div>
                    <div className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
                      {dashboard.stats.pendingWithdrawalsCount}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">Pending Orders</div>
                    <div className="text-2xl font-extrabold text-blue-600 mt-1 tabular-nums">
                      {dashboard.stats.pendingOrdersCount}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">₹5,000 Bonus Pending</div>
                    <div className="text-2xl font-extrabold text-purple-600 mt-1 tabular-nums">
                      {dashboard.stats.pendingBonusCount || 0}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                    <div className="text-[11px] font-bold text-[#6b7280] uppercase">Active Products</div>
                    <div className="text-2xl font-extrabold text-[#149e23] mt-1 tabular-nums">
                      {dashboard.stats.activePlansCount}
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-sm text-[#111827]">
                    <Shield className="w-4 h-4 text-[#149e23]" />
                    <span>Quick Control Actions</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setSection('users')}
                      className="p-4 rounded-2xl bg-[#f3faf3] hover:bg-[#e7f6e7] text-left transition"
                    >
                      <div className="font-bold text-sm text-[#149e23]">Manage Users &amp; Wallet</div>
                      <div className="text-xs text-[#6b7280] mt-0.5">
                        Add/deduct balance, block accounts, reset passwords
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('products')}
                      className="p-4 rounded-2xl bg-[#f3faf3] hover:bg-[#e7f6e7] text-left transition"
                    >
                      <div className="font-bold text-sm text-[#149e23]">Edit Plans &amp; Prices</div>
                      <div className="text-xs text-[#6b7280] mt-0.5">
                        Add, modify, hide, or delete Daily &amp; VIP products
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('finance')}
                      className="p-4 rounded-2xl bg-[#f3faf3] hover:bg-[#e7f6e7] text-left transition"
                    >
                      <div className="font-bold text-sm text-[#149e23]">Approve Deposits &amp; Payouts</div>
                      <div className="text-xs text-[#6b7280] mt-0.5">
                        Review WatchPays orders and withdrawal requests
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* USERS MANAGEMENT */}
            {section === 'users' && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 flex items-center gap-3">
                  <Search className="w-4 h-4 text-[#6b7280] shrink-0" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user by name, mobile, UID, or invite code..."
                    className="w-full text-sm bg-transparent outline-none"
                  />
                </div>

                <div className="space-y-3.5">
                  {filteredUsers.map((u) => {
                    const entry = balanceInputs[u.id] || {
                      amount: '',
                      field: 'withdrawableBalance' as const,
                    };
                    return (
                      <div
                        key={u.id}
                        className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-[15px] text-[#111827]">{u.name}</span>
                              {u.blocked && (
                                <span className="text-[11px] font-bold text-red-600">· BLOCKED</span>
                              )}
                            </div>
                            <div className="text-xs text-[#6b7280] tabular-nums mt-0.5">
                              +91 {u.phone} · UID: {u.uid} · Invite: {u.inviteCode}
                            </div>
                            <div className="text-xs font-semibold text-[#149e23] tabular-nums mt-0.5">
                              Level 1 Team: {u.team.size} members (
                              {u.team.members.filter((m) => m.totalRecharge > 0).length} deposited) ·
                              Team Recharge: ₹{u.team.totalRecharge.toLocaleString('en-IN')}
                              {u.inviteBonusStatus === 'pending' && ' · ₹5,000 Bonus Pending'}
                              {u.inviteBonusStatus === 'approved' && ' · ₹5,000 Bonus Paid'}
                            </div>
                            {u.bankDetails && (
                              <div className="text-xs text-[#374151] mt-1">
                                Bank: {u.bankDetails.holderName} · {u.bankDetails.bankName} ·{' '}
                                {u.bankDetails.accountNumber}{' '}
                                {u.bankDetails.ifscCode ? `(${u.bankDetails.ifscCode})` : ''}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
                            <div className="bg-[#f1f9f1] px-3 py-1.5 rounded-xl text-[#149e23]">
                              Withdrawable: ₹{u.withdrawableBalance.toLocaleString('en-IN')}
                            </div>
                            <div className="bg-blue-50 px-3 py-1.5 rounded-xl text-blue-700">
                              Recharge: ₹{u.rechargeBalance.toLocaleString('en-IN')}
                            </div>
                            <div className="bg-gray-100 px-3 py-1.5 rounded-xl text-[#374151]">
                              Total Dep: ₹{u.totalRecharge.toLocaleString('en-IN')}
                            </div>
                            {(u.inviteBonusStatus === 'pending' ||
                              (u.team.members.filter((m) => m.totalRecharge > 0).length >= 10 &&
                                u.inviteBonusStatus !== 'approved')) && (
                              <button
                                type="button"
                                onClick={() => handleBonusAction(u.id, 'approve')}
                                className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"
                              >
                                <Gift className="w-3.5 h-3.5" />
                                <span>Approve ₹5,000 Bonus</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Balance Adjust Row */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={entry.field}
                              onChange={(e) =>
                                setBalanceInputs((prev) => ({
                                  ...prev,
                                  [u.id]: {
                                    ...entry,
                                    field: e.target.value as 'withdrawableBalance' | 'rechargeBalance',
                                  },
                                }))
                              }
                              className="h-9 rounded-xl bg-[#f1f5f1] px-2.5 text-xs font-semibold outline-none"
                            >
                              <option value="withdrawableBalance">Withdrawable</option>
                              <option value="rechargeBalance">Recharge Bal</option>
                            </select>
                            <input
                              type="number"
                              value={entry.amount}
                              onChange={(e) =>
                                setBalanceInputs((prev) => ({
                                  ...prev,
                                  [u.id]: { ...entry, amount: e.target.value },
                                }))
                              }
                              placeholder="Amount ₹"
                              className="h-9 w-28 rounded-xl bg-[#f1f5f1] px-3 text-xs font-bold outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => handleBalanceChange(u.id, 1)}
                              className="h-9 px-3 rounded-xl bg-[#149e23] text-white text-xs font-bold"
                            >
                              + Credit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBalanceChange(u.id, -1)}
                              className="h-9 px-3 rounded-xl bg-orange-500 text-white text-xs font-bold"
                            >
                              - Deduct
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 md:justify-end">
                            <input
                              type="text"
                              value={resetPassMap[u.id] || ''}
                              onChange={(e) =>
                                setResetPassMap((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                              placeholder="New password"
                              className="h-9 w-32 rounded-xl bg-[#f1f5f1] px-3 text-xs outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleResetUserPassword(u.id)}
                              className="h-9 px-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-[#374151] flex items-center gap-1"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>Set Pass</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(u.id, u.blocked)}
                              className={`h-9 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 ${
                                u.blocked
                                  ? 'bg-green-100 text-[#149e23]'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{u.blocked ? 'Unblock' : 'Block'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.id)}
                              className="h-9 px-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PRODUCTS MANAGEMENT */}
            {section === 'products' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-base text-[#111827]">
                    All Plans &amp; Products ({dashboard.plans.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPlan({
                        title: '',
                        category: 'daily',
                        price: 500,
                        daily: 300,
                        days: 15,
                        total: 4500,
                        isLimited: false,
                        active: true,
                      })
                    }
                    className="h-10 px-4 rounded-xl green-ev-btn text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Product</span>
                  </button>
                </div>

                {editingPlan && (
                  <form
                    onSubmit={handleSavePlan}
                    className="bg-white rounded-2xl p-5 shadow-md border-2 border-[#149e23]/30 space-y-4"
                  >
                    <div className="font-bold text-sm text-[#149e23]">
                      {editingPlan.id ? `Edit ${editingPlan.title}` : 'Create New Product'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#6b7280] mb-1">Title</label>
                        <input
                          type="text"
                          value={editingPlan.title || ''}
                          onChange={(e) => setEditingPlan({ ...editingPlan, title: e.target.value })}
                          placeholder="PRODUCT I"
                          required
                          className="w-full h-10 rounded-xl bg-[#f1f5f1] px-3 text-sm font-semibold outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#6b7280] mb-1">Category</label>
                        <select
                          value={editingPlan.category || 'daily'}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              category: e.target.value as 'daily' | 'vip',
                            })
                          }
                          className="w-full h-10 rounded-xl bg-[#f1f5f1] px-3 text-sm font-semibold outline-none"
                        >
                          <option value="daily">Daily Income</option>
                          <option value="vip">VIP-Income</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#6b7280] mb-1">Price (₹)</label>
                        <input
                          type="number"
                          value={editingPlan.price ?? ''}
                          onChange={(e) =>
                            setEditingPlan({ ...editingPlan, price: Number(e.target.value) })
                          }
                          required
                          className="w-full h-10 rounded-xl bg-[#f1f5f1] px-3 text-sm font-bold outline-none tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#6b7280] mb-1">Daily Income (₹)</label>
                        <input
                          type="number"
                          value={editingPlan.daily ?? ''}
                          onChange={(e) => {
                            const daily = Number(e.target.value);
                            setEditingPlan({
                              ...editingPlan,
                              daily,
                              total: daily * Number(editingPlan.days || 1),
                            });
                          }}
                          required
                          className="w-full h-10 rounded-xl bg-[#f1f5f1] px-3 text-sm font-bold outline-none tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#6b7280] mb-1">Days</label>
                        <input
                          type="number"
                          value={editingPlan.days ?? ''}
                          onChange={(e) => {
                            const days = Number(e.target.value);
                            setEditingPlan({
                              ...editingPlan,
                              days,
                              total: Number(editingPlan.daily || 0) * days,
                            });
                          }}
                          required
                          className="w-full h-10 rounded-xl bg-[#f1f5f1] px-3 text-sm font-bold outline-none tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#6b7280] mb-1">Total Return (₹)</label>
                        <input
                          type="number"
                          value={editingPlan.total ?? ''}
                          onChange={(e) =>
                            setEditingPlan({ ...editingPlan, total: Number(e.target.value) })
                          }
                          required
                          className="w-full h-10 rounded-xl bg-[#f1f5f1] px-3 text-sm font-bold outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#374151]">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingPlan.isLimited)}
                          onChange={(e) =>
                            setEditingPlan({ ...editingPlan, isLimited: e.target.checked })
                          }
                        />
                        <span>Show Limited-Time Countdown Badge</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingPlan.active !== false}
                          onChange={(e) =>
                            setEditingPlan({ ...editingPlan, active: e.target.checked })
                          }
                        />
                        <span>Visible on Website</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="submit"
                        className="h-10 px-5 rounded-xl green-ev-btn text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Save className="w-4 h-4" />
                        <span>Save Product</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPlan(null)}
                        className="h-10 px-4 rounded-xl bg-gray-100 text-[#374151] text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {dashboard.plans.map((plan) => (
                    <div
                      key={plan.id}
                      className={`bg-white rounded-2xl p-4 shadow-sm border flex flex-col justify-between gap-3 ${
                        plan.active === false ? 'border-gray-200 opacity-60' : 'border-gray-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-sm text-[#149e23]">{plan.title}</div>
                          <div className="text-xs text-[#6b7280] mt-0.5">
                            {plan.category === 'vip' ? 'VIP-Income' : 'Daily Income'}
                            {plan.isLimited ? ' · Countdown Timer' : ''}
                            {plan.active === false ? ' · Hidden' : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingPlan({ ...plan })}
                            className="h-8 px-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold text-[#374151] flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePlanActive(plan)}
                            className="h-8 px-2.5 rounded-lg bg-[#f1f9f1] text-[#149e23] text-xs font-bold"
                          >
                            {plan.active === false ? 'Show' : 'Hide'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePlan(plan.id)}
                            className="h-8 px-2 rounded-lg bg-red-50 text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 bg-[#f4f9f4] rounded-xl py-2.5 px-2 text-center text-xs tabular-nums">
                        <div>
                          <div className="font-extrabold text-[#111827]">₹{plan.price}</div>
                          <div className="text-[10px] text-[#6b7280]">Price</div>
                        </div>
                        <div>
                          <div className="font-extrabold text-[#149e23]">₹{plan.daily}</div>
                          <div className="text-[10px] text-[#6b7280]">Daily</div>
                        </div>
                        <div>
                          <div className="font-extrabold text-[#111827]">{plan.days}</div>
                          <div className="text-[10px] text-[#6b7280]">Days</div>
                        </div>
                        <div>
                          <div className="font-extrabold text-[#149e23]">₹{plan.total}</div>
                          <div className="text-[10px] text-[#6b7280]">Total</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* FINANCE: ₹5,000 INVITE BONUS APPROVALS, WATCHPAYS ORDERS & WITHDRAWALS */}
            {section === 'finance' && (
              <div className="space-y-5">
                {/* ₹5,000 Invite Milestone Bonus Approvals */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-purple-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-extrabold text-sm text-[#111827]">
                      <Gift className="w-4 h-4 text-purple-600" />
                      <span>₹5,000 Invite Bonus Approvals (10+ Deposited Friends) ({bonusCandidates.length})</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#6b7280]">
                      Manual admin approval only
                    </span>
                  </div>

                  {bonusCandidates.length === 0 ? (
                    <p className="text-xs text-[#6b7280] py-4 text-center">
                      No users have reached 10 deposited invites or requested the ₹5,000 bonus yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {bonusCandidates.map((u) => {
                        const depCount = u.team.members.filter((m) => m.totalRecharge > 0).length;
                        return (
                          <div
                            key={u.id}
                            className="p-3.5 rounded-xl bg-[#faf8ff] border border-purple-100 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[#111827] truncate">
                                {u.name} (+91 {u.phone})
                              </div>
                              <div className="text-[11px] text-[#6b7280] tabular-nums mt-0.5">
                                Deposited Invites: <strong className="text-[#149e23]">{depCount}/10</strong> (Total:{' '}
                                {u.team.size}) · Team Recharge: ₹
                                {u.team.totalRecharge.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[11px] font-bold mt-0.5 text-purple-700">
                                Status: {(u.inviteBonusStatus || 'eligible').toUpperCase()}
                              </div>
                            </div>
                            {u.inviteBonusStatus === 'approved' ? (
                              <span className="text-xs font-bold text-[#149e23] flex items-center gap-1 shrink-0">
                                <CheckCircle2 className="w-4 h-4" /> Paid ₹5,000
                              </span>
                            ) : (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleBonusAction(u.id, 'approve')}
                                  className="h-8 px-3 rounded-lg bg-[#149e23] text-white text-xs font-bold flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Approve ₹5,000</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleBonusAction(u.id, 'reject')}
                                  className="h-8 px-2.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* WatchPays Deposit Orders */}
                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
                    <div className="flex items-center gap-2 font-extrabold text-sm text-[#111827]">
                      <Wallet className="w-4 h-4 text-[#149e23]" />
                      <span>WatchPays Deposit Orders ({dashboard.pendingOrders.length})</span>
                    </div>

                  {dashboard.pendingOrders.length === 0 ? (
                    <p className="text-xs text-[#6b7280] py-6 text-center">No WatchPays orders yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {dashboard.pendingOrders.map((ord) => (
                        <div
                          key={ord.merchantOrderNo}
                          className="p-3.5 rounded-xl bg-[#f7faf7] border border-gray-100 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#111827] truncate">
                              {ord.userName} · ₹{ord.amount.toLocaleString('en-IN')}
                            </div>
                            <div className="text-[11px] text-[#6b7280] tabular-nums truncate">
                              {ord.gatewayOrderNo || ord.merchantOrderNo} · {ord.status.toUpperCase()}
                            </div>
                          </div>
                          {ord.status === 'pending' ? (
                            <button
                              type="button"
                              onClick={() => handleApproveOrder(ord.merchantOrderNo)}
                              className="h-8 px-3 rounded-lg bg-[#149e23] text-white text-xs font-bold shrink-0 flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Credit</span>
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-[#149e23] flex items-center gap-1 shrink-0">
                              <CheckCircle2 className="w-4 h-4" /> Paid
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Withdrawal Requests */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-[#111827]">
                    <CreditCard className="w-4 h-4 text-[#149e23]" />
                    <span>Withdrawal Requests ({allWithdrawals.length})</span>
                  </div>

                  {allWithdrawals.length === 0 ? (
                    <p className="text-xs text-[#6b7280] py-6 text-center">
                      No withdrawal requests yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {allWithdrawals.map(({ userId, userName, userPhone, bankSummary, tx }) => (
                        <div
                          key={`${userId}-${tx.id}`}
                          className="p-3.5 rounded-xl bg-[#f7faf7] border border-gray-100 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[#111827]">
                                {userName} (+91 {userPhone})
                              </div>
                              <div className="text-[11px] text-[#6b7280] break-all mt-0.5">
                                {bankSummary}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-extrabold text-[#111827] tabular-nums">
                                ₹{Math.abs(tx.amount).toLocaleString('en-IN')}
                              </div>
                              <div
                                className={`text-[11px] font-bold ${
                                  tx.status === 'Success'
                                    ? 'text-[#149e23]'
                                    : tx.status === 'Rejected'
                                      ? 'text-red-600'
                                      : 'text-amber-600'
                                }`}
                              >
                                {tx.status}
                              </div>
                            </div>
                          </div>

                          {tx.status === 'Processing' && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleWithdrawalAction(userId, tx.id, 'approve')}
                                className="h-8 px-3 rounded-lg bg-[#149e23] text-white text-xs font-bold flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleWithdrawalAction(userId, tx.id, 'reject')}
                                className="h-8 px-3 rounded-lg bg-red-50 text-red-600 text-xs font-bold flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject &amp; Refund</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              </div>
            )}

            {/* WEBSITE SETTINGS */}
            {section === 'settings' && settingsDraft && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 space-y-5 max-w-3xl"
              >
                <div className="font-extrabold text-base text-[#111827]">
                  Full Website Settings
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">Website Name</label>
                    <input
                      type="text"
                      value={settingsDraft.siteName}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, siteName: e.target.value })}
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm font-semibold outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">Withdrawal Time</label>
                    <input
                      type="text"
                      value={settingsDraft.withdrawalTime}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, withdrawalTime: e.target.value })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm font-semibold outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Minimum Recharge (₹)
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.minRecharge}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, minRecharge: Number(e.target.value) })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm font-bold outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Minimum Withdrawal (₹)
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.minWithdrawal}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, minWithdrawal: Number(e.target.value) })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm font-bold outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Withdrawal Fee (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={settingsDraft.withdrawalFeePercent ?? 25}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          withdrawalFeePercent: Number(e.target.value),
                        })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm font-bold outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Team Commission (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={settingsDraft.teamCommissionPercent}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          teamCommissionPercent: Number(e.target.value),
                        })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm font-bold outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Official Channel Link
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.officialChannelUrl}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, officialChannelUrl: e.target.value })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Customer Care Handle
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.customerCareHandle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, customerCareHandle: e.target.value })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Customer Care Link
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.customerCareUrl}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, customerCareUrl: e.target.value })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">Support Hours</label>
                    <input
                      type="text"
                      value={settingsDraft.supportHours}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, supportHours: e.target.value })
                      }
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#6b7280] mb-1">
                      Change Admin Password (Optional)
                    </label>
                    <input
                      type="password"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Leave empty to keep current"
                      className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-bold text-[#374151]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.showWelcomePopup}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, showWelcomePopup: e.target.checked })
                      }
                    />
                    <span>Show Welcome Popup After Login</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.maintenanceMode}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, maintenanceMode: e.target.checked })
                      }
                    />
                    <span className="text-red-600">Enable Maintenance Mode</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="h-12 px-6 rounded-2xl green-ev-btn btn-animated text-white font-bold text-sm flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Website Settings</span>
                </button>
              </form>
            )}
          </>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] bg-[#111827] text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
