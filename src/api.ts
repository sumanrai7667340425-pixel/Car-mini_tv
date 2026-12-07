import type { BankDetails, PlanItem, UserProfile } from './types';

const TOKEN_KEY = 'green_ev_auth_token';
const STORE_KEY = 'green_ev_local_store_v1';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

const PLAN_CATALOG: PlanItem[] = [
  { id: 'limited-offer', title: 'LIMITED-TIME OFFER', category: 'daily', price: 800, daily: 3698, days: 3, total: 11094, isLimited: true },
  { id: 'product-a', title: 'PRODUCT A', category: 'daily', price: 290, daily: 255, days: 60, total: 15300 },
  { id: 'product-b', title: 'PRODUCT B', category: 'daily', price: 560, daily: 1428, days: 17, total: 24276 },
  { id: 'product-c', title: 'PRODUCT C', category: 'daily', price: 1400, daily: 4218, days: 10, total: 42180 },
  { id: 'product-d', title: 'PRODUCT D', category: 'daily', price: 1250, daily: 1086, days: 10, total: 10860 },
  { id: 'product-e', title: 'PRODUCT E', category: 'daily', price: 2200, daily: 1580, days: 28, total: 44240 },
  { id: 'product-f', title: 'PRODUCT F', category: 'daily', price: 2300, daily: 6370, days: 7, total: 44590 },
  { id: 'product-g', title: 'PRODUCT G', category: 'daily', price: 3000, daily: 2500, days: 20, total: 50000 },
  { id: 'product-h', title: 'PRODUCT H', category: 'daily', price: 3300, daily: 8800, days: 5, total: 44000 },
  { id: 'vip-1', title: 'VIP CHARGER I', category: 'vip', price: 5000, daily: 1850, days: 30, total: 55500 },
  { id: 'vip-2', title: 'VIP CHARGER II', category: 'vip', price: 10000, daily: 4200, days: 25, total: 105000 },
  { id: 'vip-3', title: 'VIP STATION III', category: 'vip', price: 20000, daily: 9600, days: 20, total: 192000 },
];

interface LocalStoreData {
  users: Array<UserProfile & { password: string; referredByCode?: string | null }>;
  sessions: Record<string, string>; // token -> userId
}

function getLocalStore(): LocalStoreData {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.users)) return parsed;
    }
  } catch {
    // fall through
  }

  // Seed default user Suman Kumar (UID 185580, phone 9546754040, invite 9A469C)
  const defaultStore: LocalStoreData = {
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
        bankDetails: null,
        collections: [],
        transactions: [],
        team: {
          size: 0,
          totalRecharge: 0,
          members: [],
        },
      },
    ],
    sessions: {},
  };
  saveLocalStore(defaultStore);
  return defaultStore;
}

function saveLocalStore(data: LocalStoreData) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function buildClientUserResponse(user: LocalStoreData['users'][0], store: LocalStoreData): UserProfile {
  const teamMembers = store.users
    .filter((u) => u.referredByCode === user.inviteCode)
    .map((m) => ({
      id: m.id,
      uid: m.uid,
      name: m.name,
      phoneMasked: `+91 ${m.phone.slice(0, 2)}****${m.phone.slice(-4)}`,
      totalRecharge: m.totalRecharge,
      createdAt: new Date().toISOString(),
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
    bankDetails: user.bankDetails,
    collections: user.collections,
    transactions: user.transactions,
    team: {
      size: teamMembers.length,
      totalRecharge: teamRecharge,
      members: teamMembers,
    },
  };
}

function executeLocalApi<T>(endpoint: string, options: RequestInit = {}): T {
  const method = options.method || 'GET';
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const store = getLocalStore();

  if (endpoint === '/api/plans') {
    return { plans: PLAN_CATALOG } as unknown as T;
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

    const uid = String(Math.floor(100000 + Math.random() * 899999));
    const invCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const refCode = inviteCode ? String(inviteCode).trim().toUpperCase() : null;

    const newUser = {
      id: `user-${Math.random().toString(36).slice(2, 9)}`,
      uid,
      name: cleanName,
      phone: cleanPhone,
      password: cleanPass,
      inviteCode: invCode,
      referredByCode: refCode,
      withdrawableBalance: 0,
      rechargeBalance: 0,
      totalRecharge: 0,
      totalIncome: 0,
      fixedIncome: 0,
      bankDetails: null,
      collections: [],
      transactions: [],
      team: { size: 0, totalRecharge: 0, members: [] },
    };

    store.users.push(newUser);
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    store.sessions[token] = newUser.id;
    saveLocalStore(store);

    return { token, user: buildClientUserResponse(newUser, store) } as unknown as T;
  }

  if (endpoint === '/api/auth/login') {
    const { phone, password } = body;
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const user = store.users.find((u) => u.phone === cleanPhone && u.password === password);
    if (!user) throw new Error('Invalid mobile number or password.');

    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    store.sessions[token] = user.id;
    saveLocalStore(store);

    return { token, user: buildClientUserResponse(user, store) } as unknown as T;
  }

  // Auth required endpoints
  const authHeader = options.headers ? (options.headers as Record<string, string>)['Authorization'] || '' : '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : getStoredToken();
  const userId = token ? store.sessions[token] : null;
  const currentUser = userId ? store.users.find((u) => u.id === userId) : null;

  if (!currentUser) {
    throw new Error('Unauthorized');
  }

  if (endpoint === '/api/auth/logout') {
    if (token) delete store.sessions[token];
    saveLocalStore(store);
    return { ok: true } as unknown as T;
  }

  if (endpoint === '/api/me') {
    return { user: buildClientUserResponse(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/wallet/deposit') {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 290) throw new Error('Minimum recharge amount is ₹290.');

    currentUser.rechargeBalance += amount;
    currentUser.totalRecharge += amount;
    currentUser.transactions.unshift({
      id: `tx-${Math.random().toString(36).slice(2, 8)}`,
      type: 'deposit',
      title: 'Wallet Recharge',
      amount,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta: body.utr ? `UTR: ${body.utr}` : 'Instant UPI Recharge',
    });

    saveLocalStore(store);
    return { user: buildClientUserResponse(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/wallet/withdraw') {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 200) throw new Error('Minimum withdrawal amount is ₹200.');
    if (!currentUser.bankDetails) throw new Error('Please save your bank details first.');
    if (amount > currentUser.withdrawableBalance) throw new Error('Insufficient withdrawable balance.');

    currentUser.withdrawableBalance -= amount;
    currentUser.transactions.unshift({
      id: `tx-${Math.random().toString(36).slice(2, 8)}`,
      type: 'withdraw',
      title: 'Bank Withdrawal',
      amount: -amount,
      status: 'Processing',
      createdAt: new Date().toISOString(),
      meta: currentUser.bankDetails.bankName || currentUser.bankDetails.upiId,
    });

    saveLocalStore(store);
    return { user: buildClientUserResponse(currentUser, store) } as unknown as T;
  }

  if (endpoint === '/api/plans/buy') {
    const plan = PLAN_CATALOG.find((p) => p.id === body.planId);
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
    });

    saveLocalStore(store);
    return { user: buildClientUserResponse(currentUser, store) } as unknown as T;
  }

  if (endpoint.startsWith('/api/plans/') && endpoint.endsWith('/claim')) {
    const purchaseId = endpoint.split('/')[3];
    const purchase = currentUser.collections.find((c) => c.id === purchaseId);
    if (!purchase) throw new Error('Subscription not found.');
    if (purchase.daysClaimed >= purchase.totalDays) throw new Error('Plan already completed.');

    purchase.daysClaimed += 1;
    purchase.lastClaimedAt = new Date().toISOString();
    currentUser.withdrawableBalance += purchase.dailyIncome;
    currentUser.totalIncome += purchase.dailyIncome;

    currentUser.transactions.unshift({
      id: `tx-${Math.random().toString(36).slice(2, 8)}`,
      type: 'income',
      title: `Daily Income · ${purchase.title}`,
      amount: purchase.dailyIncome,
      status: 'Success',
      createdAt: new Date().toISOString(),
    });

    saveLocalStore(store);
    return { user: buildClientUserResponse(currentUser, store) } as unknown as T;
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
    return { user: buildClientUserResponse(currentUser, store) } as unknown as T;
  }

  throw new Error('Not found');
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  try {
    const token = getStoredToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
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
  } catch (netErr) {
    // If backend server is not running (e.g. on Vercel static hosting), fallback transparently to local storage store!
    try {
      return executeLocalApi<T>(url, options);
    } catch (localErr) {
      throw localErr;
    }
  }
}

export const api = {
  getPlans: () => request<{ plans: PlanItem[] }>('/api/plans'),
  register: (payload: any) => request<{ token: string; user: UserProfile }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: any) => request<{ token: string; user: UserProfile }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getMe: () => request<{ user: UserProfile }>('/api/me'),
  deposit: (amount: number, utr?: string) => request<{ user: UserProfile }>('/api/wallet/deposit', { method: 'POST', body: JSON.stringify({ amount, utr }) }),
  withdraw: (amount: number) => request<{ user: UserProfile }>('/api/wallet/withdraw', { method: 'POST', body: JSON.stringify({ amount }) }),
  buyPlan: (planId: string) => request<{ user: UserProfile }>('/api/plans/buy', { method: 'POST', body: JSON.stringify({ planId }) }),
  claimIncome: (purchaseId: string) => request<{ user: UserProfile }>(`/api/plans/${encodeURIComponent(purchaseId)}/claim`, { method: 'POST' }),
  saveBank: (details: BankDetails) => request<{ user: UserProfile }>('/api/account/bank', { method: 'POST', body: JSON.stringify(details) }),
};
