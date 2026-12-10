import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');

interface BankDetails {
  holderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
}

interface PlanPurchase {
  id: string;
  planId: string;
  title: string;
  price: number;
  dailyIncome: number;
  totalDays: number;
  daysClaimed: number;
  totalReturn: number;
  purchasedAt: string;
  lastClaimedAt: string | null;
}

interface TransactionRecord {
  id: string;
  type: 'deposit' | 'withdraw' | 'purchase' | 'income' | 'commission';
  title: string;
  amount: number;
  status: 'Success' | 'Processing' | 'Rejected';
  createdAt: string;
  meta?: string;
}

interface UserRecord {
  id: string;
  uid: string;
  name: string;
  phone: string;
  passwordHash: string;
  passwordSalt: string;
  inviteCode: string;
  referredByCode: string | null;
  withdrawableBalance: number;
  rechargeBalance: number;
  totalRecharge: number;
  totalIncome: number;
  fixedIncome: number;
  blocked?: boolean;
  inviteBonusStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  inviteBonusRequestedAt?: string | null;
  hasCompletedFirstRecharge: boolean;
  bankDetails: BankDetails | null;
  collections: PlanPurchase[];
  transactions: TransactionRecord[];
  createdAt: string;
}

interface PendingOrder {
  merchantOrderNo: string;
  gatewayOrderNo: string;
  userId: string;
  amount: number;
  status: 'pending' | 'success';
  createdAt: string;
}

interface PlanCatalogItem {
  id: string;
  title: string;
  category: 'daily' | 'vip';
  price: number;
  daily: number;
  days: number;
  total: number;
  isLimited?: boolean;
  active?: boolean;
}

interface SiteSettings {
  siteName: string;
  minRecharge: number;
  minWithdrawal: number;
  withdrawalFeePercent: number;
  withdrawalTime: string;
  teamCommissionPercent: number;
  officialChannelUrl: string;
  customerCareHandle: string;
  customerCareUrl: string;
  supportHours: string;
  showWelcomePopup: boolean;
  maintenanceMode: boolean;
}

interface StoreData {
  settingsVersion?: number;
  users: UserRecord[];
  sessions: Record<string, string>;
  adminSessions: Record<string, boolean>;
  adminPasswordHash: string;
  adminPasswordSalt: string;
  pendingOrders: PendingOrder[];
  plans: PlanCatalogItem[];
  settings: SiteSettings;
}

const DEFAULT_PLANS: PlanCatalogItem[] = [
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

const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'Green EV',
  minRecharge: 100,
  minWithdrawal: 160,
  withdrawalFeePercent: 25,
  withdrawalTime: '7:00 AM - 6:00 PM',
  teamCommissionPercent: 10,
  officialChannelUrl: 'https://t.me/+VTaItINBDsJmOTBl',
  customerCareHandle: '@Green_EV_india',
  customerCareUrl: 'https://t.me/Green_EV_india',
  supportHours: '7:00 AM – 6:00 PM IST',
  showWelcomePopup: true,
  maintenanceMode: false,
};

function hashPassword(password: string, salt?: string) {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

function verifyPassword(password: string, salt: string, expectedHash: string) {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function generateUid(existing: UserRecord[]): string {
  let uid = '';
  do {
    uid = String(Math.floor(100000 + Math.random() * 899999));
  } while (existing.some((u) => u.uid === uid));
  return uid;
}

function generateInviteCode(existing: UserRecord[]): string {
  let code = '';
  do {
    code = crypto.randomBytes(3).toString('hex').toUpperCase();
  } while (existing.some((u) => u.inviteCode === code));
  return code;
}

function loadStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<StoreData>;
      if (Array.isArray(parsed.users) && parsed.sessions) {
        let mutated = false;
        if (!parsed.adminPasswordHash || !parsed.adminPasswordSalt) {
          const adm = hashPassword(process.env.ADMIN_PANEL_PASSWORD || '9546');
          parsed.adminPasswordHash = adm.hash;
          parsed.adminPasswordSalt = adm.salt;
          mutated = true;
        }
        if (!parsed.adminSessions) {
          parsed.adminSessions = {};
          mutated = true;
        }
        if (!Array.isArray(parsed.pendingOrders)) {
          parsed.pendingOrders = [];
          mutated = true;
        }
        if (!Array.isArray(parsed.plans) || parsed.plans.length === 0) {
          parsed.plans = DEFAULT_PLANS.map((p) => ({ ...p }));
          mutated = true;
        }
        if (!parsed.settings) {
          parsed.settings = { ...DEFAULT_SETTINGS };
          mutated = true;
        } else {
          parsed.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
        }
        if ((parsed.settingsVersion || 1) < 2) {
          parsed.settings.minRecharge = 100;
          parsed.settings.minWithdrawal = 160;
          parsed.settings.teamCommissionPercent = 10;
          parsed.settingsVersion = 2;
          mutated = true;
        }
        if ((parsed.settingsVersion || 1) < 3) {
          parsed.settings.withdrawalFeePercent = 25;
          parsed.settings.officialChannelUrl = 'https://t.me/+VTaItINBDsJmOTBl';
          parsed.settings.customerCareHandle = '@Green_EV_india';
          parsed.settings.customerCareUrl = 'https://t.me/Green_EV_india';
          parsed.settingsVersion = 3;
          mutated = true;
        }
        const hydrated = parsed as StoreData;
        if (mutated) saveStore(hydrated);
        return hydrated;
      }
    } catch {
      // fall through to seed
    }
  }

  const { hash, salt } = hashPassword('123456');
  const adm = hashPassword(process.env.ADMIN_PANEL_PASSWORD || '9546');
  const seeded: StoreData = {
    settingsVersion: 3,
    users: [
      {
        id: 'user-suman-185580',
        uid: '185580',
        name: 'Suman Kumar',
        phone: '9546754040',
        passwordHash: hash,
        passwordSalt: salt,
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
      },
    ],
    sessions: {},
    adminSessions: {},
    adminPasswordHash: adm.hash,
    adminPasswordSalt: adm.salt,
    pendingOrders: [],
    plans: DEFAULT_PLANS.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS },
  };
  saveStore(seeded);
  return seeded;
}

function saveStore(data: StoreData) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function sanitizePhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(-10);
}

function buildUserResponse(user: UserRecord, store: StoreData) {
  const myCode = user.inviteCode.trim().toUpperCase();
  const teamMembers = store.users
    .filter((u) => (u.referredByCode || '').trim().toUpperCase() === myCode)
    .map((member) => ({
      id: member.id,
      uid: member.uid,
      name: member.name,
      phoneMasked: `+91 ${member.phone.slice(0, 2)}****${member.phone.slice(-4)}`,
      totalRecharge: member.totalRecharge,
      createdAt: member.createdAt,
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
    inviteBonusStatus: user.inviteBonusStatus || 'none',
    inviteBonusRequestedAt: user.inviteBonusRequestedAt || null,
    bankDetails: user.bankDetails,
    collections: user.collections,
    transactions: user.transactions,
    createdAt: user.createdAt,
    team: {
      size: teamMembers.length,
      totalRecharge: teamRecharge,
      members: teamMembers,
    },
  };
}

function buildAdminDashboard(store: StoreData) {
  const users = store.users.map((u) => buildUserResponse(u, store));
  const pendingOrders = store.pendingOrders.map((order) => {
    const user = store.users.find((u) => u.id === order.userId);
    return {
      ...order,
      userName: user?.name || 'Unknown User',
      userPhone: user?.phone || '',
    };
  });

  const pendingWithdrawalsCount = store.users.reduce(
    (sum, u) =>
      sum + u.transactions.filter((t) => t.type === 'withdraw' && t.status === 'Processing').length,
    0
  );

  const pendingBonusCount = users.filter((u) => {
    const depositedCount = u.team.members.filter((m) => m.totalRecharge > 0).length;
    return u.inviteBonusStatus === 'pending' || (depositedCount >= 10 && u.inviteBonusStatus !== 'approved');
  }).length;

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
      pendingBonusCount,
      activePlansCount: store.plans.filter((p) => p.active !== false).length,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  function getAuthUser(req: express.Request, store: StoreData): UserRecord | null {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return null;
    const userId = store.sessions[token];
    if (!userId) return null;
    return store.users.find((u) => u.id === userId) || null;
  }

  function isAdminAuthorized(req: express.Request, store: StoreData): boolean {
    const adminToken = String(req.headers['x-admin-token'] || '').trim();
    if (!adminToken) return false;
    return Boolean(store.adminSessions[adminToken]);
  }

  function generateWatchPaysSignature(params: Record<string, any>, apiKey: string): string {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        cleaned[k] = v;
      }
    }
    const sortedKeys = Object.keys(cleaned).sort();
    let signStr = '';
    for (const k of sortedKeys) {
      signStr += `${k}=${cleaned[k]}&`;
    }
    signStr += `key=${apiKey}`;
    return crypto.createHash('md5').update(signStr).digest('hex');
  }

  function generateWatchPaysPayoutSignature(
    params: {
      account_number: string;
      amount: string;
      bank_name: string;
      callback_url: string;
      ifsc: string;
      merchant_id: string;
      name: string;
      transaction_id: string;
    },
    payoutKey: string
  ): string {
    const signStr =
      params.account_number +
      params.amount +
      params.bank_name +
      params.callback_url +
      params.ifsc +
      params.merchant_id +
      params.name +
      params.transaction_id +
      payoutKey;
    return crypto.createHash('md5').update(signStr).digest('hex');
  }

  function creditUserDeposit(
    store: StoreData,
    user: UserRecord,
    rounded: number,
    meta: string,
    title = 'WatchPays Recharge'
  ) {
    user.rechargeBalance += rounded;
    user.totalRecharge += rounded;
    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'deposit',
      title,
      amount: rounded,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta,
    });

    if (!user.hasCompletedFirstRecharge) {
      user.hasCompletedFirstRecharge = true;
      if (user.referredByCode) {
        const refCode = user.referredByCode.trim().toUpperCase();
        const referrer = store.users.find((u) => u.inviteCode.trim().toUpperCase() === refCode);
        if (referrer) {
          const pct = Number(store.settings.teamCommissionPercent || 10) / 100;
          const commission = Math.round(rounded * pct);
          referrer.withdrawableBalance += commission;
          referrer.totalIncome += commission;
          referrer.transactions.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            type: 'commission',
            title: `${store.settings.teamCommissionPercent}% Team Commission (${user.name})`,
            amount: commission,
            status: 'Success',
            createdAt: new Date().toISOString(),
            meta: `Level 1 referral recharge ₹${rounded}`,
          });
        }
      }
    }
  }

  app.get('/api/config', (_req, res) => {
    const store = loadStore();
    res.json({
      settings: store.settings,
      plans: store.plans.filter((p) => p.active !== false),
    });
  });

  app.get('/api/plans', (_req, res) => {
    const store = loadStore();
    res.json({ plans: store.plans.filter((p) => p.active !== false) });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, phone, password, confirmPassword, inviteCode } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanPhone = sanitizePhone(String(phone || ''));
    const cleanPassword = String(password || '');
    const cleanConfirm = String(confirmPassword || '');
    const cleanRef = String(inviteCode || '').trim().toUpperCase();

    if (cleanName.length < 2 || cleanName.length > 60) {
      return res.status(400).json({ error: 'Please enter your valid name.' });
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (cleanPassword !== cleanConfirm) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const store = loadStore();
    if (store.users.some((u) => u.phone === cleanPhone)) {
      return res.status(409).json({ error: 'This mobile number is already registered.' });
    }

    const validReferrer = cleanRef
      ? store.users.find(
          (u) => u.inviteCode.trim().toUpperCase() === cleanRef || u.uid.trim() === cleanRef
        )
      : null;

    const { hash, salt } = hashPassword(cleanPassword);
    const newUser: UserRecord = {
      id: `user-${crypto.randomUUID()}`,
      uid: generateUid(store.users),
      name: cleanName,
      phone: cleanPhone,
      passwordHash: hash,
      passwordSalt: salt,
      inviteCode: generateInviteCode(store.users),
      referredByCode: validReferrer ? validReferrer.inviteCode : null,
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
    };

    const token = crypto.randomBytes(32).toString('hex');
    store.users.push(newUser);
    store.sessions[token] = newUser.id;
    saveStore(store);

    return res.status(201).json({
      token,
      user: buildUserResponse(newUser, store),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { phone, password } = req.body || {};
    const cleanPhone = sanitizePhone(String(phone || ''));
    const cleanPassword = String(password || '');

    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (!cleanPassword) {
      return res.status(400).json({ error: 'Please enter your password.' });
    }

    const store = loadStore();
    const user = store.users.find((u) => u.phone === cleanPhone);
    if (!user || !verifyPassword(cleanPassword, user.passwordSalt, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid mobile number or password.' });
    }
    if (user.blocked) {
      return res.status(403).json({ error: 'Your account has been suspended. Please contact Customer Care.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    store.sessions[token] = user.id;
    saveStore(store);

    return res.json({
      token,
      user: buildUserResponse(user, store),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const store = loadStore();
    if (token && store.sessions[token]) {
      delete store.sessions[token];
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.get('/api/me', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return res.json({ user: buildUserResponse(user, store) });
  });

  // WatchPays Order Create
  const readEnv = (...keys: string[]): string => {
    for (const key of keys) {
      const raw = process.env[key];
      if (raw && raw.trim()) {
        return raw.trim().replace(/^["']|["']$/g, '').trim();
      }
    }
    return '';
  };

  app.post('/api/watchpays/create', async (req, res) => {
    const merchant_id = readEnv('WATCHPAYS_MERCHANT_ID', 'MERCHANT_ID');
    const api_key = readEnv('WATCHPAYS_API_KEY', 'WATCHPAYS_PAYIN_API_KEY', 'PAYIN_API_KEY');
    if (!merchant_id || !api_key) {
      return res.status(500).json({
        success: false,
        error:
          'WatchPays credentials missing. Add WATCHPAYS_MERCHANT_ID and WATCHPAYS_API_KEY in Environment Variables and redeploy.',
      });
    }

    const store = loadStore();
    const minRecharge = Number(store.settings.minRecharge || 100);
    const amount = Number(req.body?.amount);
    const userId = String(req.body?.userId || 'guest').trim();
    if (!Number.isFinite(amount) || amount < minRecharge) {
      return res.status(400).json({ success: false, error: `Minimum recharge amount is ₹${minRecharge}.` });
    }
    if (amount > 500000) {
      return res.status(400).json({ success: false, error: 'Maximum single recharge is ₹5,00,000.' });
    }

    const rounded = Math.round(amount);
    const amountStr = rounded.toFixed(2);
    const merchant_order_no = `ORD${Date.now()}${Math.floor(100 + Math.random() * 900)}`;
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    const callback_url = `${proto}://${host}/api/watchpays/callback`;

    const params = {
      merchant_id,
      amount: amountStr,
      merchant_order_no,
      callback_url,
    };
    const signature = generateWatchPaysSignature(params, api_key);

    try {
      const wpRes = await fetch('https://api.watchpays.com/v1/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchant_id,
          api_key,
          amount: amountStr,
          merchant_order_no,
          callback_url,
          extra: userId,
          signature,
        }),
      });
      const wpText = await wpRes.text();
      let wpData: any = {};
      try {
        wpData = JSON.parse(wpText);
      } catch {
        return res.status(502).json({ success: false, error: `Invalid gateway response (HTTP ${wpRes.status}).` });
      }

      if (!wpData || !wpData.success || !wpData.payment_url) {
        return res.status(400).json({
          success: false,
          error: wpData?.message || wpData?.error || 'Failed to create WatchPays order.',
        });
      }

      store.pendingOrders.unshift({
        merchantOrderNo: wpData.merchant_order_no || merchant_order_no,
        gatewayOrderNo: wpData.order_no || '',
        userId,
        amount: rounded,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      saveStore(store);

      return res.json({
        success: true,
        merchant_order_no: wpData.merchant_order_no || merchant_order_no,
        order_no: wpData.order_no || '',
        amount: wpData.amount || amountStr,
        payment_url: wpData.payment_url,
        status: wpData.status || 'created',
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to reach WatchPays gateway.',
      });
    }
  });

  // WatchPays Auto-Credit Callback
  const handleWatchPaysCallback = (req: express.Request, res: express.Response) => {
    const { orderNo, merchantOrder, status, amount } = req.body || {};
    if (!merchantOrder) {
      return res.status(400).send('invalid');
    }

    const store = loadStore();
    const order = store.pendingOrders.find((o) => o.merchantOrderNo === merchantOrder);
    if (!order) {
      return res.status(200).send('success');
    }

    if (order.status === 'success') {
      return res.status(200).send('success');
    }

    const paidAmount = Number(amount);
    if (String(status).toLowerCase() === 'success' && Math.abs(paidAmount - order.amount) < 0.01) {
      order.status = 'success';
      if (orderNo) order.gatewayOrderNo = String(orderNo);
      const user = store.users.find((u) => u.id === order.userId);
      if (user) {
        creditUserDeposit(
          store,
          user,
          order.amount,
          `Gateway Order: ${order.gatewayOrderNo || order.merchantOrderNo}`
        );
      }
      saveStore(store);
    }

    return res.status(200).send('success');
  };

  app.post('/api/watchpays/callback', handleWatchPaysCallback);
  app.post('/api/wallet/callback', handleWatchPaysCallback);

  // Order status check for automatic client balance refresh after redirect back
  app.get('/api/watchpays/status/:merchantOrderNo', (req, res) => {
    const store = loadStore();
    const order = store.pendingOrders.find((o) => o.merchantOrderNo === req.params.merchantOrderNo);
    if (!order) {
      return res.json({ status: 'unknown', credited: false });
    }
    const user = store.users.find((u) => u.id === order.userId);
    return res.json({
      status: order.status,
      amount: order.amount,
      order_no: order.gatewayOrderNo,
      credited: order.status === 'success',
      user: user ? buildUserResponse(user, store) : undefined,
    });
  });

  app.post('/api/wallet/deposit', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const minRecharge = Number(store.settings.minRecharge || 100);
    const amount = Number(req.body?.amount);
    const utr = String(req.body?.utr || '').trim();
    if (!Number.isFinite(amount) || amount < minRecharge) {
      return res.status(400).json({ error: `Minimum recharge amount is ₹${minRecharge}.` });
    }
    if (amount > 500000) {
      return res.status(400).json({ error: 'Maximum single recharge is ₹5,00,000.' });
    }

    const rounded = Math.round(amount);
    creditUserDeposit(store, user, rounded, utr ? `Order/UTR: ${utr}` : 'WatchPays Recharge');
    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
  });

  // WatchPays Payout Withdrawal
  app.post('/api/wallet/withdraw', async (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const minWithdrawal = Number(store.settings.minWithdrawal || 160);
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < minWithdrawal) {
      return res.status(400).json({ error: `Minimum withdrawal amount is ₹${minWithdrawal}.` });
    }
    if (amount > 500000) {
      return res.status(400).json({ error: 'Maximum single withdrawal is ₹5,00,000.' });
    }
    if (
      !user.bankDetails ||
      !user.bankDetails.holderName ||
      !user.bankDetails.bankName ||
      !user.bankDetails.accountNumber ||
      !user.bankDetails.ifscCode
    ) {
      return res.status(400).json({
        error: 'Please save your complete Bank Account details (Name, Bank, Account No, IFSC) first.',
      });
    }
    if (amount > user.withdrawableBalance) {
      return res.status(400).json({ error: 'Insufficient withdrawable balance.' });
    }

    const merchant_id = readEnv('WATCHPAYS_MERCHANT_ID', 'MERCHANT_ID');
    const payout_key = readEnv('WATCHPAYS_PAYOUT_API_KEY', 'WATCHPAYS_PAYOUT_KEY', 'PAYOUT_API_KEY', 'PAYOUT_KEY');
    if (!merchant_id || !payout_key) {
      return res.status(500).json({
        error:
          'WatchPays payout credentials missing. Add WATCHPAYS_MERCHANT_ID and WATCHPAYS_PAYOUT_API_KEY in Environment Variables and redeploy.',
      });
    }

    const rounded = Math.round(amount);
    const feePercent = Math.max(0, Math.min(90, Number(store.settings.withdrawalFeePercent ?? 25)));
    const feeAmount = Math.round((rounded * feePercent) / 100);
    const netPayout = Math.max(1, rounded - feeAmount);
    const amountStr = String(netPayout);
    const transaction_id = `WD_${Math.floor(Date.now() / 1000)}${Math.floor(10 + Math.random() * 89)}`;
    const account_number = user.bankDetails.accountNumber.replace(/\s+/g, '').trim();
    const ifsc = user.bankDetails.ifscCode.trim().toUpperCase();
    const name = user.bankDetails.holderName.trim();
    const bank_name = user.bankDetails.bankName.trim();

    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    const callback_url = `${proto}://${host}/api/watchpays/payout-callback`;

    const signature = generateWatchPaysPayoutSignature(
      {
        account_number,
        amount: amountStr,
        bank_name,
        callback_url,
        ifsc,
        merchant_id,
        name,
        transaction_id,
      },
      payout_key
    );

    try {
      const formBody = new URLSearchParams({
        merchant_id,
        amount: amountStr,
        transaction_id,
        account_number,
        ifsc,
        name,
        bank_name,
        callback_url,
        signature,
      });

      const wpRes = await fetch('http://api.watchpays.com/payout/payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody.toString(),
      });
      const wpText = await wpRes.text();
      let wpData: any = {};
      try {
        wpData = JSON.parse(wpText);
      } catch {
        return res.status(502).json({ error: `Invalid WatchPays payout response (HTTP ${wpRes.status}).` });
      }

      if (!wpData || String(wpData.status).toLowerCase() !== 'success') {
        return res.status(400).json({
          error: wpData?.message || wpData?.error || 'WatchPays payout request failed.',
        });
      }

      const finalTxId = String(wpData?.data?.transaction_id || transaction_id);
      user.withdrawableBalance -= rounded;
      user.transactions.unshift({
        id: finalTxId,
        type: 'withdraw',
        title: 'Bank Withdrawal',
        amount: -rounded,
        status: 'Processing',
        createdAt: new Date().toISOString(),
        meta: `${bank_name} · ${account_number} · Fee ₹${feeAmount} (${feePercent}%) · Net ₹${netPayout} · ${finalTxId}`,
      });

      saveStore(store);
      return res.json({
        user: buildUserResponse(user, store),
        transaction_id: finalTxId,
        feeAmount,
        netPayout,
        payout: wpData.data || null,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to reach WatchPays payout gateway.',
      });
    }
  });

  // WatchPays Payout Callback Webhook (JSON payload)
  const handleWatchPaysPayoutCallback = (req: express.Request, res: express.Response) => {
    const { merchant_id, transaction_id, status } = req.body || {};
    if (!transaction_id || !status) {
      return res.status(400).send('invalid');
    }

    const expectedMerchantId = readEnv('WATCHPAYS_MERCHANT_ID', 'MERCHANT_ID');
    if (expectedMerchantId && merchant_id && String(merchant_id).trim() !== expectedMerchantId) {
      return res.status(403).send('invalid merchant');
    }

    const store = loadStore();
    const txId = String(transaction_id).trim();
    const normalized = String(status).toUpperCase();

    for (const user of store.users) {
      const tx = user.transactions.find((t) => t.id === txId && t.type === 'withdraw');
      if (tx) {
        if (tx.status === 'Processing') {
          if (normalized === 'SUCCESS') {
            tx.status = 'Success';
            saveStore(store);
          } else if (normalized === 'FAILED') {
            tx.status = 'Rejected';
            user.withdrawableBalance += Math.abs(tx.amount);
            saveStore(store);
          }
        }
        break;
      }
    }

    return res.status(200).send('success');
  };

  app.post('/api/watchpays/payout-callback', handleWatchPaysPayoutCallback);
  app.post('/payout-callback', handleWatchPaysPayoutCallback);

  app.get('/api/watchpays/payout-status/:transactionId', (req, res) => {
    const store = loadStore();
    const txId = String(req.params.transactionId || '').trim();
    for (const user of store.users) {
      const tx = user.transactions.find((t) => t.id === txId && t.type === 'withdraw');
      if (tx) {
        return res.json({
          transaction_id: txId,
          status: tx.status === 'Success' ? 'SUCCESS' : tx.status === 'Rejected' ? 'FAILED' : 'PROCESSING',
          user: buildUserResponse(user, store),
        });
      }
    }
    return res.json({ transaction_id: txId, status: 'UNKNOWN' });
  });

  app.post('/api/plans/buy', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const planId = String(req.body?.planId || '');
    const plan = store.plans.find((p) => p.id === planId && p.active !== false);
    if (!plan) {
      return res.status(404).json({ error: 'Selected plan not found.' });
    }

    const availableFunds = user.rechargeBalance + user.withdrawableBalance;
    if (availableFunds < plan.price) {
      return res.status(400).json({
        error: `Insufficient balance. Please recharge at least ₹${plan.price - availableFunds}.`,
        needsRecharge: true,
        shortfall: plan.price - availableFunds,
      });
    }

    let remaining = plan.price;
    if (user.rechargeBalance >= remaining) {
      user.rechargeBalance -= remaining;
      remaining = 0;
    } else {
      remaining -= user.rechargeBalance;
      user.rechargeBalance = 0;
      user.withdrawableBalance -= remaining;
    }

    const purchase: PlanPurchase = {
      id: `plan-${crypto.randomUUID().slice(0, 8)}`,
      planId: plan.id,
      title: plan.title,
      price: plan.price,
      dailyIncome: plan.daily,
      totalDays: plan.days,
      daysClaimed: 0,
      totalReturn: plan.total,
      purchasedAt: new Date().toISOString(),
      lastClaimedAt: null,
    };

    user.collections.unshift(purchase);
    user.fixedIncome += plan.daily;
    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'purchase',
      title: `Purchased ${plan.title}`,
      amount: -plan.price,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta: `₹${plan.daily.toLocaleString('en-IN')}/day × ${plan.days} days`,
    });

    saveStore(store);
    return res.json({ user: buildUserResponse(user, store), purchase });
  });

  // Daily Plan Income Claim (24-hour cooldown cycle for totalDays)
  app.post('/api/plans/claim', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const purchaseId = String(req.body?.purchaseId || '').trim();
    const purchase = user.collections.find((c) => c.id === purchaseId);
    if (!purchase) {
      return res.status(404).json({ error: 'Active plan not found.' });
    }
    if (purchase.daysClaimed >= purchase.totalDays) {
      return res.status(400).json({ error: 'All daily income for this plan has already been claimed.' });
    }

    const CLAIM_INTERVAL_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    if (purchase.lastClaimedAt) {
      const elapsed = now - Date.parse(purchase.lastClaimedAt);
      if (elapsed < CLAIM_INTERVAL_MS) {
        const remainingSec = Math.ceil((CLAIM_INTERVAL_MS - elapsed) / 1000);
        const hrs = Math.floor(remainingSec / 3600);
        const mins = Math.floor((remainingSec % 3600) / 60);
        return res.status(400).json({
          error: `Next claim available in ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m.`,
        });
      }
    }

    purchase.daysClaimed += 1;
    purchase.lastClaimedAt = new Date(now).toISOString();
    user.withdrawableBalance += purchase.dailyIncome;
    user.totalIncome += purchase.dailyIncome;
    if (purchase.daysClaimed >= purchase.totalDays) {
      user.fixedIncome = Math.max(0, user.fixedIncome - purchase.dailyIncome);
    }

    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'income',
      title: `Daily Claim — ${purchase.title}`,
      amount: purchase.dailyIncome,
      status: 'Success',
      createdAt: new Date(now).toISOString(),
      meta: `Day ${purchase.daysClaimed}/${purchase.totalDays}`,
    });

    saveStore(store);
    return res.json({
      user: buildUserResponse(user, store),
      claimedAmount: purchase.dailyIncome,
      daysClaimed: purchase.daysClaimed,
      totalDays: purchase.totalDays,
    });
  });

  app.post('/api/account/bank', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const holderName = String(req.body?.holderName || '').trim();
    const bankName = String(req.body?.bankName || '').trim();
    const accountNumber = String(req.body?.accountNumber || '').replace(/\s+/g, '').trim();
    const ifscCode = String(req.body?.ifscCode || '').trim().toUpperCase();

    if (!holderName) {
      return res.status(400).json({ error: 'Account holder name is required.' });
    }
    if (!bankName) {
      return res.status(400).json({ error: 'Bank name is required.' });
    }
    if (!accountNumber || !/^\d{6,24}$/.test(accountNumber)) {
      return res.status(400).json({ error: 'Please enter a valid bank account number.' });
    }
    if (!ifscCode || !/^[A-Z0-9]{11}$/.test(ifscCode)) {
      return res.status(400).json({ error: 'Please enter a valid 11-character IFSC code.' });
    }

    user.bankDetails = { holderName, bankName, accountNumber, ifscCode };
    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
  });

  // Request ₹5,000 Invite Bonus (10 Deposited Friends Milestone — requires Admin approval, never auto-credited)
  app.post('/api/team/request-bonus', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const myCode = user.inviteCode.trim().toUpperCase();
    const depositedInviteCount = store.users.filter(
      (u) => (u.referredByCode || '').trim().toUpperCase() === myCode && u.totalRecharge > 0
    ).length;

    if (depositedInviteCount < 10) {
      return res.status(400).json({
        error: `Invite ${10 - depositedInviteCount} more deposited ${
          10 - depositedInviteCount === 1 ? 'friend' : 'friends'
        } to claim your ₹5,000 bonus! (${depositedInviteCount}/10 completed)`,
      });
    }
    if (user.inviteBonusStatus === 'approved') {
      return res.status(400).json({ error: '₹5,000 invite bonus already approved & credited.' });
    }
    if (user.inviteBonusStatus === 'pending') {
      return res.json({ user: buildUserResponse(user, store) });
    }

    user.inviteBonusStatus = 'pending';
    user.inviteBonusRequestedAt = new Date().toISOString();
    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
  });

  // ==========================
  // FULL-CONTROL ADMIN PANEL API
  // ==========================
  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password || '').trim();
    const store = loadStore();
    if (!verifyPassword(password, store.adminPasswordSalt, store.adminPasswordHash)) {
      return res.status(401).json({ error: 'Invalid admin password.' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    store.adminSessions[token] = true;
    saveStore(store);
    return res.json({ token, dashboard: buildAdminDashboard(store) });
  });

  app.get('/api/admin/dashboard', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    return res.json(buildAdminDashboard(store));
  });

  app.post('/api/admin/settings', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const body = req.body || {};
    store.settings = {
      ...store.settings,
      siteName: String(body.siteName || store.settings.siteName).trim(),
      minRecharge: Math.max(1, Number(body.minRecharge ?? store.settings.minRecharge)),
      minWithdrawal: Math.max(1, Number(body.minWithdrawal ?? store.settings.minWithdrawal)),
      withdrawalFeePercent: Math.max(
        0,
        Math.min(90, Number(body.withdrawalFeePercent ?? store.settings.withdrawalFeePercent ?? 25))
      ),
      withdrawalTime: String(body.withdrawalTime || store.settings.withdrawalTime).trim(),
      teamCommissionPercent: Math.max(0, Math.min(100, Number(body.teamCommissionPercent ?? store.settings.teamCommissionPercent))),
      officialChannelUrl: String(body.officialChannelUrl || store.settings.officialChannelUrl).trim(),
      customerCareHandle: String(body.customerCareHandle || store.settings.customerCareHandle).trim(),
      customerCareUrl: String(body.customerCareUrl || store.settings.customerCareUrl).trim(),
      supportHours: String(body.supportHours || store.settings.supportHours).trim(),
      showWelcomePopup: Boolean(body.showWelcomePopup ?? store.settings.showWelcomePopup),
      maintenanceMode: Boolean(body.maintenanceMode ?? store.settings.maintenanceMode),
    };
    if (body.newAdminPassword && String(body.newAdminPassword).trim().length >= 4) {
      const nextAdm = hashPassword(String(body.newAdminPassword).trim());
      store.adminPasswordHash = nextAdm.hash;
      store.adminPasswordSalt = nextAdm.salt;
    }
    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.post('/api/admin/plans', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const b = req.body || {};
    const title = String(b.title || '').trim().toUpperCase();
    const price = Number(b.price);
    const daily = Number(b.daily);
    const days = Number(b.days);
    const total = Number(b.total) || daily * days;
    const category = b.category === 'vip' ? 'vip' : 'daily';

    if (!title || !Number.isFinite(price) || price <= 0 || !Number.isFinite(daily) || !Number.isFinite(days)) {
      return res.status(400).json({ error: 'Please provide valid product title, price, daily income, and days.' });
    }

    const existingIdx = b.id ? store.plans.findIndex((p) => p.id === b.id) : -1;
    if (existingIdx >= 0) {
      store.plans[existingIdx] = {
        ...store.plans[existingIdx],
        title,
        category,
        price,
        daily,
        days,
        total,
        isLimited: Boolean(b.isLimited),
        active: b.active !== false,
      };
    } else {
      store.plans.push({
        id: `plan-${crypto.randomUUID().slice(0, 8)}`,
        title,
        category,
        price,
        daily,
        days,
        total,
        isLimited: Boolean(b.isLimited),
        active: b.active !== false,
      });
    }
    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.delete('/api/admin/plans/:planId', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    store.plans = store.plans.filter((p) => p.id !== req.params.planId);
    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.post('/api/admin/users/:userId/balance', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const user = store.users.find((u) => u.id === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const field = req.body?.field === 'rechargeBalance' ? 'rechargeBalance' : 'withdrawableBalance';
    const delta = Math.round(Number(req.body?.delta));
    const reason = String(req.body?.reason || 'Admin Balance Adjustment').trim();
    if (!Number.isFinite(delta) || delta === 0) {
      return res.status(400).json({ error: 'Enter a valid non-zero amount.' });
    }

    if (field === 'rechargeBalance') {
      user.rechargeBalance = Math.max(0, user.rechargeBalance + delta);
      if (delta > 0) user.totalRecharge += delta;
    } else {
      user.withdrawableBalance = Math.max(0, user.withdrawableBalance + delta);
      if (delta > 0) user.totalIncome += delta;
    }

    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: delta >= 0 ? 'deposit' : 'withdraw',
      title: reason,
      amount: delta,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta: `Admin (${field === 'rechargeBalance' ? 'Recharge' : 'Withdrawable'})`,
    });

    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.post('/api/admin/users/:userId/update', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const user = store.users.find((u) => u.id === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      user.name = req.body.name.trim();
    }
    if (typeof req.body?.blocked === 'boolean') {
      user.blocked = req.body.blocked;
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.trim().length >= 6) {
      const next = hashPassword(req.body.newPassword.trim());
      user.passwordHash = next.hash;
      user.passwordSalt = next.salt;
    }

    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.delete('/api/admin/users/:userId', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    store.users = store.users.filter((u) => u.id !== req.params.userId);
    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.post('/api/admin/orders/:merchantOrderNo/approve', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const order = store.pendingOrders.find((o) => o.merchantOrderNo === req.params.merchantOrderNo);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.status === 'success') {
      return res.json(buildAdminDashboard(store));
    }

    order.status = 'success';
    const user = store.users.find((u) => u.id === order.userId);
    if (user) {
      creditUserDeposit(store, user, order.amount, `Approved Order: ${order.gatewayOrderNo || order.merchantOrderNo}`);
    }
    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  app.post('/api/admin/withdrawals/:userId/:txId', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const user = store.users.find((u) => u.id === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const tx = user.transactions.find((t) => t.id === req.params.txId && t.type === 'withdraw');
    if (!tx) return res.status(404).json({ error: 'Withdrawal transaction not found.' });

    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    if (tx.status !== 'Processing') {
      return res.json(buildAdminDashboard(store));
    }

    if (action === 'approve') {
      tx.status = 'Success';
    } else {
      tx.status = 'Rejected';
      user.withdrawableBalance += Math.abs(tx.amount);
    }

    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  // Admin Approval / Rejection for ₹5,000 10-Friends Invite Bonus
  app.post('/api/admin/bonus/:userId', (req, res) => {
    const store = loadStore();
    if (!isAdminAuthorized(req, store)) {
      return res.status(401).json({ error: 'Admin unauthorized.' });
    }
    const user = store.users.find((u) => u.id === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    if (action === 'approve') {
      if (user.inviteBonusStatus === 'approved') {
        return res.json(buildAdminDashboard(store));
      }
      user.inviteBonusStatus = 'approved';
      user.withdrawableBalance += 5000;
      user.totalIncome += 5000;
      user.transactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        type: 'commission',
        title: '₹5,000 Invite Bonus (10 Friends · Admin Approved)',
        amount: 5000,
        status: 'Success',
        createdAt: new Date().toISOString(),
        meta: 'Level 1 invite milestone bonus (withdrawable)',
      });
    } else if (user.inviteBonusStatus !== 'approved') {
      user.inviteBonusStatus = 'rejected';
    }

    saveStore(store);
    return res.json(buildAdminDashboard(store));
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Green EV server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
