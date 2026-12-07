import type {
  AdminDashboardData,
  BankDetails,
  PendingOrderRecord,
  PlanItem,
  SiteSettings,
  UserProfile,
} from './types';

const TOKEN_KEY = 'green_ev_auth_token';
const ADMIN_TOKEN_KEY = 'green_ev_admin_token';
const STORE_KEY = 'green_ev_local_store_v3';
const PENDING_ORDER_KEY = 'green_ev_pending_watchpays_order';

export interface WatchPaysOrderResponse {
  success: boolean;
  merchant_order_no: string;
  order_no: string;
  amount: string;
  payment_url: string;
  status: string;
}

export interface StoredPendingOrder {
  merchant_order_no: string;
  order_no: string;
  amount: number;
  userId: string;
  createdAt: string;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function getAdminToken(): string | null {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null) {
  try {
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function getPendingOrder(): StoredPendingOrder | null {
  try {
    const raw = localStorage.getItem(PENDING_ORDER_KEY);
    return raw ? (JSON.parse(raw) as StoredPendingOrder) : null;
  } catch {
    return null;
  }
}

export function setPendingOrder(order: StoredPendingOrder | null) {
  try {
    if (order) localStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(order));
    else localStorage.removeItem(PENDING_ORDER_KEY);
  } catch {
    // ignore
  }
}

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'Green EV',
  minRecharge: 290,
  minWithdrawal: 200,
  withdrawalTime: '7:00 AM - 6:00 PM',
  teamCommissionPercent: 70,
  officialChannelUrl: 'https://t.me/GreenEV_Official',
  customerCareHandle: '@GreenEV_Support',
  customerCareUrl: 'https://t.me/GreenEV_Support',
  supportHours: '7:00 AM – 6:00 PM IST',
  showWelcomePopup: true,
  maintenanceMode: false,
};

const DEFAULT_PLANS: PlanItem[] = [
  { id: 'limited-offer', title: 'LIMITED-TIME OFFER', category: 'daily', price: 800, daily: 3698, days: 3, total: 11094, isLimited: true, active: true },
  { id: 'product-a', title: 'PRODUCT A', category: 'daily', price: 290, daily: 255, days: 60, total: 15300, active: true },
  { id: 'product-b', title: 'PRODUCT B', category: 'daily', price: 560, daily: 1428, days: 17, total: 24276, active: true },
  { id: 'product-c', title: 'PRODUCT C', category: 'daily', price: 1400, daily: 4218, days: 10, total: 42180, active: true },
  { id: 'product-d', title: 'PRODUCT D', category: 'daily', price: 1250, daily: 1086, days: 10, total: 10860, active: true },
  { id: 'product-e', title: 'PRODUCT E', category: 'daily', price: 2200, daily: 1580, days: 28, total: 44240, active: true },
  { id: 'product-f', title: 'PRODUCT F', category: 'daily', price: 2300, daily: 6370, days: 7, total: 44590, active: true },
  { id: 'product-g', title: 'PRODUCT G', category: 'daily', price: 3000, daily: 2500, days: 20, total: 50000, active: true },
  { id: 'product-h', title: 'PRODUCT H', category: 'daily', price: 3300, daily: 8800, days: 5, total: 44000, active: true },
  { id: 'vip-1', title: 'VIP CHARGER I', category: 'vip', price: 5000, daily: 1850, days: 30, total: 55500, active: true },
  { id: 'vip-2', title: 'VIP CHARGER II', category: 'vip', price: 10000, daily: 4200, days: 25, total: 105000, active: true },
  { id: 'vip-3', title: 'VIP STATION III', category: 'vip', price: 20000, daily: 9600, days: 20, total: 192000, active: true },
];

interface LocalStoreData {
  users: Array<
    UserProfile & {
      password: string;
      referredByCode?: string | null;
      hasCompletedFirstRecharge?: boolean;
    }
  >;
  sessions: Record<string, string>;
  adminPassword: string;
  plans: PlanItem[];
  settings: SiteSettings;
  pendingOrders: PendingOrderRecord[];
}

function getLocalStore(): LocalStoreData {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      if (Array.isArray(parsed.users)) {
        return {
          users: parsed.users,
          sessions: parsed.sessions || {},
          adminPassword: parsed.adminPassword || '9546',
          plans: Array.isArray(parsed.plans) && parsed.plans.length ? parsed.plans : DEFAULT_PLANS.map((p) => ({ ...p })),
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
          pendingOrders: Array.isArray(parsed.pendingOrders) ? parsed.pendingOrders : [],
        };
      }
    }
  } catch {
    // fall through
  }

  const seeded: LocalStoreData = {
    users: [
      {
        id: 'user-suman-185580',
        uid: '185580',
        name: 'Suman Kumar',
        phone: '9546754040',
        password: '123456',
        inviteCode: '9A469C',
        referredByCode: null,
        withdrawableBalance: 0,
        rechargeBalance: 0,
        totalRecharge: 0,
        totalIncome: 0,
        fixedIncome: 0,
        blocked: false,
        hasCompletedFirstRecharge: false,
        bankDetails: null,
        collections: [],
        transactions: [],
        createdAt: '2026-11-03T06:00:00.000Z',
        team: { size: 0, totalRecharge: 0, members: [] },
      },
    ],
    sessions: {},
    adminPassword: '9546',
    plans: DEFAULT_PLANS.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS },
    pendingOrders: [],
  };
  saveLocalStore(seeded);
  return seeded;
}

function saveLocalStore(data: LocalStoreData) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function buildLocalUser(user: LocalStoreData['users'][0], store: LocalStoreData): UserProfile {
  const teamMembers = store.users
    .filter((u) => u.referredByCode === user.inviteCode)
    .map((m) => ({
      id: m.id,
      uid: m.uid,
      name: m.name,
      phoneMasked: `+91 ${m.phone.slice(0, 2)}****${m.phone.slice(-4)}`,
      totalRecharge: m.totalRecharge,
      createdAt: m.createdAt || new Date().toISOString(),
    }));
  const teamRecharge = teamMembers.reduce((sum, m) => sum + m.totalRecharge, 0);

  return {
    id: user.id,
    uid: user.uid,
    name: user.name,
    phone: user.phone,
    inviteCode: user.inviteCode,
    withdrawableBalance: user.withdrawableBalance,
    rechargeBalance: user.rechargeBalance,
    totalRecharge: user.totalRecharge,
    totalIncome: user.totalIncome,
    fixedIncome: user.fixedIncome,
    blocked: Boolean(user.blocked),
    bankDetails: user.bankDetails,
    collections: user.collections,
    transactions: user.transactions,
    createdAt: user.createdAt,
    team: { size: teamMembers.length, totalRecharge: teamRecharge, members: teamMembers },
  };
}

function buildLocalDashboard(store: LocalStoreData): AdminDashboardData {
  const users = store.users.map((u) => buildLocalUser(u, store));
  const pendingOrders = store.pendingOrders.map((o) => {
    const u = store.users.find((x) => x.id === o.userId);
    return { ...o, userName: u?.name || 'User', userPhone: u?.phone || '' };
  });
  const pendingWithdrawalsCount = store.users.reduce(
    (s, u) => s + u.transactions.filter((t) => t.type === 'withdraw' && t.status === 'Processing').length,
    0
  );
  return {
    settings: store.settings,
    plans: store.plans,
    users,
    pendingOrders,
    stats: {
      totalUsers: store.users.length,
      totalRecharge: store.users.reduce((s, u) => s + u.totalRecharge, 0),
      totalWithdrawable: store.users.reduce((s, u) => s + u.withdrawableBalance, 0),
      pendingWithdrawalsCount,
      pendingOrdersCount: store.pendingOrders.filter((o) => o.status === 'pending').length,
      activePlansCount: store.plans.filter((p) => p.active !== false).length,
    },
  };
}

function localCreditDeposit(store: LocalStoreData, user: LocalStoreData['users'][0], amount: number, meta: string) {
  user.rechargeBalance += amount;
  user.totalRecharge += amount;
  user.transactions.unshift({
    id: `tx-${Math.random().toString(36).slice(2, 8)}`,
    type: 'deposit',
    title: 'WatchPays Recharge',
    amount,
    status: 'Success',
    createdAt: new Date().toISOString(),
    meta,
  });

  if (!user.hasCompletedFirstRecharge) {
    user.hasCompletedFirstRecharge = true;
    if (user.referredByCode) {
      const ref = store.users.find((u) => u.inviteCode === user.referredByCode);
      if (ref) {
        const comm = Math.round((amount * store.settings.teamCommissionPercent) / 100);
        ref.withdrawableBalance += comm;
        ref.totalIncome += comm;
        ref.transactions.unshift({
          id: `tx-${Math.random().toString(36).slice(2, 8)}`,
          type: 'commission',
          title: `${store.settings.teamCommissionPercent}% Team Commission (${user.name})`,
          amount: comm,
          status: 'Success',
          createdAt: new Date().toISOString(),
          meta: `Level 1 referral recharge ₹${amount}`,
        });
      }
    }
  }
}

function executeLocalApi<T>(endpoint: string, options: RequestInit = {}): T {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const store = getLocalStore();

  if (endpoint === '/api/config') {
    return {
      settings: store.settings,
      plans: store.plans.filter((p) => p.active !== false),
    } as unknown as T;
  }

  if (endpoint === '/api/plans') {
    return { plans: store.plans.filter((p) => p.active !== false) } as unknown as T;
  }

  if (endpoint === '/api/auth/register') {
    const { name, phone, password, confirmPassword, inviteCode } = body;
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const cleanPass = String(password || '');

    if (cleanName.length < 2) throw new Error('Please enter your valid name.');
    if (!/^\d{10}$/.test(cleanPhone)) throw new Error('Please enter a valid 10-digit mobile number.');
    if (cleanPass.length < 6) throw new Error('Password must be at least 6 characters.');
    if (cleanPass !== confirmPassword) throw new Error('Passwords do not match.');
    if (store.users.some((u) => u.phone === cleanPhone)) {
      throw new Error('This mobile number is already registered.');
    }

    const newUser: LocalStoreData['users'][0] = {
      id: `user-${Math.random().toString(36).slice(2, 9)}`,
      uid: String(Math.floor(100000 + Math.random() * 899999)),
      name: cleanName,
      phone: cleanPhone,
      password: cleanPass,
      inviteCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
      referredByCode: inviteCode ? String(inviteCode).trim().toUpperCase() : null,
      withdrawableBalance: 0,
      rechargeBalance: 0,
      totalRecharge: 0,
      totalIncome: 0,
      fixedIncome: 0,
      blocked: false,
      hasCompletedFirstRecharge: false,
      bankDetails: null,
      collections: [],
      transactions: [],
      createdAt: new Date().toISOString(),
      team: { size: 0, totalRecharge: 0, members: [] },
    };

    store.users.push(newUser);
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    store.sessions[token] = newUser.id;
    saveLocalStore(store);
    return { token, user: buildLocalUser(newUser, store) } as unknown as T;
  }

  if (endpoint === '/api/auth/login') {
    const { phone, password } = body;
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const user = store.users.find((u) => u.phone === cleanPhone && u.password === password);
    if (!user) throw new Error('Invalid mobile number or password.');
    if (user.blocked) throw new Error('Your account has been suspended. Please contact Customer Care.');

    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    store.sessions[token] = user.id;
    saveLocalStore(store);
    return { token, user: buildLocalUser(user, store) } as unknown as T;
  }

  // Admin endpoints (local fallback for Vercel)
  if (endpoint === '/api/admin/login') {
    if (String(body.password || '').trim() !== store.adminPassword) {
      throw new Error('Invalid admin password.');
    }
    return { token: 'local-admin-token', dashboard: buildLocalDashboard(store) } as unknown as T;
  }

  if (endpoint.startsWith('/api/admin/')) {
    if (endpoint === '/api/admin/dashboard') {
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint === '/api/admin/settings') {
      store.settings = {
        ...store.settings,
        ...body,
        minRecharge: Math.max(1, Number(body.minRecharge ?? store.settings.minRecharge)),
        minWithdrawal: Math.max(1, Number(body.minWithdrawal ?? store.settings.minWithdrawal)),
        teamCommissionPercent: Math.max(0, Math.min(100, Number(body.teamCommissionPercent ?? store.settings.teamCommissionPercent))),
      };
      if (body.newAdminPassword && String(body.newAdminPassword).trim().length >= 4) {
        store.adminPassword = String(body.newAdminPassword).trim();
      }
      saveLocalStore(store);
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint === '/api/admin/plans' && method === 'POST') {
      const idx = body.id ? store.plans.findIndex((p) => p.id === body.id) : -1;
      const item: PlanItem = {
        id: idx >= 0 ? store.plans[idx].id : `plan-${Math.random().toString(36).slice(2, 8)}`,
        title: String(body.title || '').trim().toUpperCase(),
        category: body.category === 'vip' ? 'vip' : 'daily',
        price: Number(body.price),
        daily: Number(body.daily),
        days: Number(body.days),
        total: Number(body.total) || Number(body.daily) * Number(body.days),
        isLimited: Boolean(body.isLimited),
        active: body.active !== false,
      };
      if (idx >= 0) store.plans[idx] = item;
      else store.plans.push(item);
      saveLocalStore(store);
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint.startsWith('/api/admin/plans/') && method === 'DELETE') {
      const planId = decodeURIComponent(endpoint.split('/')[4]);
      store.plans = store.plans.filter((p) => p.id !== planId);
      saveLocalStore(store);
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint.startsWith('/api/admin/users/') && endpoint.endsWith('/balance')) {
      const userId = decodeURIComponent(endpoint.split('/')[4]);
      const user = store.users.find((u) => u.id === userId);
      if (!user) throw new Error('User not found.');
      const delta = Math.round(Number(body.delta));
      const field = body.field === 'rechargeBalance' ? 'rechargeBalance' : 'withdrawableBalance';
      if (field === 'rechargeBalance') {
        user.rechargeBalance = Math.max(0, user.rechargeBalance + delta);
        if (delta > 0) user.totalRecharge += delta;
      } else {
        user.withdrawableBalance = Math.max(0, user.withdrawableBalance + delta);
        if (delta > 0) user.totalIncome += delta;
      }
      user.transactions.unshift({
        id: `tx-${Math.random().toString(36).slice(2, 8)}`,
        type: delta >= 0 ? 'deposit' : 'withdraw',
        title: String(body.reason || 'Admin Balance Adjustment'),
        amount: delta,
        status: 'Success',
        createdAt: new Date().toISOString(),
        meta: `Admin (${field === 'rechargeBalance' ? 'Recharge' : 'Withdrawable'})`,
      });
      saveLocalStore(store);
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint.startsWith('/api/admin/users/') && endpoint.endsWith('/update')) {
      const userId = decodeURIComponent(endpoint.split('/')[4]);
      const user = store.users.find((u) => u.id === userId);
      if (!user) throw new Error('User not found.');
      if (typeof body.name === 'string' && body.name.trim().length >= 2) user.name = body.name.trim();
      if (typeof body.blocked === 'boolean') user.blocked = body.blocked;
      if (typeof body.newPassword === 'string' && body.newPassword.trim().length >= 6) {
        user.password = body.newPassword.trim();
      }
      saveLocalStore(store);
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint.startsWith('/api/admin/users/') && method === 'DELETE') {
      const userId = decodeURIComponent(endpoint.split('/')[4]);
      store.users = store.users.filter((u) => u.id !== userId);
      saveLocalStore(store);
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint.startsWith('/api/admin/orders/') && endpoint.endsWith('/approve')) {
      const orderNo = decodeURIComponent(endpoint.split('/')[4]);
      const order = store.pendingOrders.find((o) => o.merchantOrderNo === orderNo);
      if (order && order.status !== 'success') {
        order.status = 'success';
        const user = store.users.find((u) => u.id === order.userId);
        if (user) localCreditDeposit(store, user, order.amount, `Approved Order: ${order.gatewayOrderNo || order.merchantOrderNo}`);
        saveLocalStore(store);
      }
      return buildLocalDashboard(store) as unknown as T;
    }
    if (endpoint.startsWith('/api/admin/withdrawals/')) {
      const parts = endpoint.split('/');
      const userId = decodeURIComponent(parts[4]);
      const txId = decodeURIComponent(parts[5]);
      const user = store.users.find((u) => u.id === userId);
      const tx = user?.transactions.find((t) => t.id === txId);
      if (user && tx && tx.status === 'Processing') {
        if (body.action === 'reject') {
          tx.status = 'Rejected';
          user.withdrawableBalance += Math.abs(tx.amount);
        } else {
          tx.status = 'Success';
        }
        saveLocalStore(store);
      }
      return buildLocalDashboard(store) as unknown as T;
    }
  }

  // User auth endpoints
  const token = getStoredToken();
  const userId = token ? store.sessions[token] : null;
  const currentUser = userId ? store.users.find((u) => u.id === userId) : null;
  if (!currentUser) throw new Error('Unauthorized');

  if (endpoint === '/api/auth/logout') {
    if (token) delete store.sessions[token];
    saveLocalStore(store);
    return { ok: true } as unknown as T;
  }

  if (endpoint === '/api/me') {
    return { user: buildLocalUser(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/wallet/deposit') {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < store.settings.minRecharge) {
      throw new Error(`Minimum recharge amount is ₹${store.settings.minRecharge}.`);
    }
    localCreditDeposit(store, currentUser, Math.round(amount), body.utr ? `Order/UTR: ${body.utr}` : 'WatchPays Recharge');
    saveLocalStore(store);
    return { user: buildLocalUser(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/wallet/withdraw') {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < store.settings.minWithdrawal) {
      throw new Error(`Minimum withdrawal amount is ₹${store.settings.minWithdrawal}.`);
    }
    if (!currentUser.bankDetails) throw new Error('Please save your bank details first.');
    if (amount > currentUser.withdrawableBalance) throw new Error('Insufficient withdrawable balance.');

    currentUser.withdrawableBalance -= Math.round(amount);
    currentUser.transactions.unshift({
      id: `tx-${Math.random().toString(36).slice(2, 8)}`,
      type: 'withdraw',
      title: 'Bank Withdrawal',
      amount: -Math.round(amount),
      status: 'Processing',
      createdAt: new Date().toISOString(),
      meta: currentUser.bankDetails.bankName || currentUser.bankDetails.upiId,
    });
    saveLocalStore(store);
    return { user: buildLocalUser(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/plans/buy') {
    const plan = store.plans.find((p) => p.id === body.planId && p.active !== false);
    if (!plan) throw new Error('Plan not found.');
    const available = currentUser.rechargeBalance + currentUser.withdrawableBalance;
    if (available < plan.price) {
      const err = new Error(`Insufficient balance. Shortfall ₹${plan.price - available}`) as Error & {
        needsRecharge?: boolean;
        shortfall?: number;
      };
      err.needsRecharge = true;
      err.shortfall = plan.price - available;
      throw err;
    }

    let rem = plan.price;
    if (currentUser.rechargeBalance >= rem) {
      currentUser.rechargeBalance -= rem;
    } else {
      rem -= currentUser.rechargeBalance;
      currentUser.rechargeBalance = 0;
      currentUser.withdrawableBalance -= rem;
    }

    currentUser.collections.unshift({
      id: `plan-${Math.random().toString(36).slice(2, 8)}`,
      planId: plan.id,
      title: plan.title,
      price: plan.price,
      dailyIncome: plan.daily,
      totalDays: plan.days,
      daysClaimed: 0,
      totalReturn: plan.total,
      purchasedAt: new Date().toISOString(),
      lastClaimedAt: null,
    });
    currentUser.fixedIncome += plan.daily;
    currentUser.transactions.unshift({
      id: `tx-${Math.random().toString(36).slice(2, 8)}`,
      type: 'purchase',
      title: `Purchased ${plan.title}`,
      amount: -plan.price,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta: `₹${plan.daily.toLocaleString('en-IN')}/day × ${plan.days} days`,
    });
    saveLocalStore(store);
    return { user: buildLocalUser(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/account/bank') {
    currentUser.bankDetails = {
      holderName: String(body.holderName || ''),
      bankName: String(body.bankName || ''),
      accountNumber: String(body.accountNumber || ''),
      ifscCode: String(body.ifscCode || '').toUpperCase(),
      upiId: String(body.upiId || ''),
    };
    saveLocalStore(store);
    return { user: buildLocalUser(currentUser, store) } as unknown as T;
  }

  throw new Error('Not found');
}

// Try real backend server first (AI Studio / full-stack Node); fall back to localStorage on static Vercel
async function request<T>(url: string, options: RequestInit = {}, isAdmin = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (isAdmin) {
    const adminToken = getAdminToken();
    if (adminToken) headers['X-Admin-Token'] = adminToken;
  } else {
    const token = getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(url, { ...options, headers });
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json') && res.status !== 404) {
      const data = await res.json();
      if (!res.ok) {
        const err = new Error(data.error || 'Something went wrong') as Error & {
          needsRecharge?: boolean;
          shortfall?: number;
        };
        err.needsRecharge = data.needsRecharge;
        err.shortfall = data.shortfall;
        throw err;
      }
      return data as T;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
      throw err;
    }
  }

  return executeLocalApi<T>(url, options);
}

export const api = {
  getConfig: () => request<{ settings: SiteSettings; plans: PlanItem[] }>('/api/config'),
  getPlans: () => request<{ plans: PlanItem[] }>('/api/plans'),
  register: (payload: any) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: any) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getMe: () => request<{ user: UserProfile }>('/api/me'),
  deposit: (amount: number, utr?: string) =>
    request<{ user: UserProfile }>('/api/wallet/deposit', { method: 'POST', body: JSON.stringify({ amount, utr }) }),
  withdraw: (amount: number) =>
    request<{ user: UserProfile }>('/api/wallet/withdraw', { method: 'POST', body: JSON.stringify({ amount }) }),
  buyPlan: (planId: string) =>
    request<{ user: UserProfile }>('/api/plans/buy', { method: 'POST', body: JSON.stringify({ planId }) }),
  saveBank: (details: BankDetails) =>
    request<{ user: UserProfile }>('/api/account/bank', { method: 'POST', body: JSON.stringify(details) }),

  // Live WatchPays order creation (always hits real server / Vercel serverless function)
  createWatchPaysOrder: async (amount: number, userId: string): Promise<WatchPaysOrderResponse> => {
    const res = await fetch('/api/watchpays/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, userId }),
    });
    const text = await res.text();
    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Payment gateway API unavailable. Please verify server deployment.');
    }
    if (!res.ok || !data?.success || !data?.payment_url) {
      throw new Error(data?.error || data?.message || 'Unable to open WatchPays payment gateway.');
    }

    // Track locally too so Vercel local Admin panel sees pending orders
    try {
      const store = getLocalStore();
      store.pendingOrders.unshift({
        merchantOrderNo: data.merchant_order_no,
        gatewayOrderNo: data.order_no || '',
        userId,
        amount: Math.round(Number(data.amount || amount)),
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      saveLocalStore(store);
    } catch {
      // ignore
    }

    return data as WatchPaysOrderResponse;
  },

  // Check if WatchPays callback automatically marked the order as paid
  checkWatchPaysStatus: async (
    merchantOrderNo: string
  ): Promise<{ status: string; credited: boolean; amount?: number; order_no?: string; user?: UserProfile }> => {
    // Try Express route first, then Vercel serverless query route
    for (const url of [
      `/api/watchpays/status/${encodeURIComponent(merchantOrderNo)}`,
      `/api/watchpays/status?order=${encodeURIComponent(merchantOrderNo)}`,
    ]) {
      try {
        const res = await fetch(url);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return await res.json();
        }
      } catch {
        // try next
      }
    }
    return { status: 'pending', credited: false };
  },

  // Admin Panel APIs
  adminLogin: (password: string) =>
    request<{ token: string; dashboard: AdminDashboardData }>(
      '/api/admin/login',
      { method: 'POST', body: JSON.stringify({ password }) },
      true
    ),
  adminDashboard: () => request<AdminDashboardData>('/api/admin/dashboard', {}, true),
  adminSaveSettings: (payload: Partial<SiteSettings> & { newAdminPassword?: string }) =>
    request<AdminDashboardData>('/api/admin/settings', { method: 'POST', body: JSON.stringify(payload) }, true),
  adminSavePlan: (payload: Partial<PlanItem>) =>
    request<AdminDashboardData>('/api/admin/plans', { method: 'POST', body: JSON.stringify(payload) }, true),
  adminDeletePlan: (planId: string) =>
    request<AdminDashboardData>(`/api/admin/plans/${encodeURIComponent(planId)}`, { method: 'DELETE' }, true),
  adminAdjustBalance: (userId: string, field: 'withdrawableBalance' | 'rechargeBalance', delta: number, reason: string) =>
    request<AdminDashboardData>(
      `/api/admin/users/${encodeURIComponent(userId)}/balance`,
      { method: 'POST', body: JSON.stringify({ field, delta, reason }) },
      true
    ),
  adminUpdateUser: (userId: string, payload: { name?: string; blocked?: boolean; newPassword?: string }) =>
    request<AdminDashboardData>(
      `/api/admin/users/${encodeURIComponent(userId)}/update`,
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  adminDeleteUser: (userId: string) =>
    request<AdminDashboardData>(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }, true),
  adminApproveOrder: (merchantOrderNo: string) =>
    request<AdminDashboardData>(
      `/api/admin/orders/${encodeURIComponent(merchantOrderNo)}/approve`,
      { method: 'POST' },
      true
    ),
  adminHandleWithdrawal: (userId: string, txId: string, action: 'approve' | 'reject') =>
    request<AdminDashboardData>(
      `/api/admin/withdrawals/${encodeURIComponent(userId)}/${encodeURIComponent(txId)}`,
      { method: 'POST', body: JSON.stringify({ action }) },
      true
    ),
};
