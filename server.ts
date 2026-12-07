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
  upiId: string;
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
  status: 'Success' | 'Processing';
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
  hasCompletedFirstRecharge: boolean;
  bankDetails: BankDetails | null;
  collections: PlanPurchase[];
  transactions: TransactionRecord[];
  createdAt: string;
}

interface StoreData {
  users: UserRecord[];
  sessions: Record<string, string>; // token -> userId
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
}

const PLAN_CATALOG: PlanCatalogItem[] = [
  { id: 'limited-offer', title: 'LIMITED-TIME OFFER', category: 'daily', price: 800, daily: 3698, days: 3, total: 11094, isLimited: true },
  { id: 'product-a', title: 'PRODUCT A', category: 'daily', price: 290, daily: 255, days: 60, total: 15300 },
  { id: 'product-b', title: 'PRODUCT B', category: 'daily', price: 560, daily: 1428, days: 17, total: 24276 },
  { id: 'product-c', title: 'PRODUCT C', category: 'daily', price: 1400, daily: 4218, days: 10, total: 42180 },
  { id: 'product-d', title: 'PRODUCT D', category: 'daily', price: 1250, daily: 1086, days: 10, total: 10860 },
  { id: 'product-e', title: 'PRODUCT E', category: 'daily', price: 2200, daily: 1580, days: 28, total: 44240 },
  { id: 'product-f', title: 'PRODUCT F', category: 'daily', price: 2300, daily: 6370, days: 7, total: 44590 },
  { id: 'product-g', title: 'PRODUCT G', category: 'daily', price: 3000, daily: 2500, days: 20, total: 50000 },
  { id: 'product-h', title: 'PRODUCT H', category: 'daily', price: 3300, daily: 8800, days: 5, total: 44000 },
  // VIP-Income plans
  { id: 'vip-1', title: 'VIP CHARGER I', category: 'vip', price: 5000, daily: 1850, days: 30, total: 55500 },
  { id: 'vip-2', title: 'VIP CHARGER II', category: 'vip', price: 10000, daily: 4200, days: 25, total: 105000 },
  { id: 'vip-3', title: 'VIP STATION III', category: 'vip', price: 20000, daily: 9600, days: 20, total: 192000 },
];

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
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as StoreData;
      if (Array.isArray(parsed.users) && parsed.sessions) {
        return parsed;
      }
    } catch {
      // fall through to seed
    }
  }

  // Seed default account exactly matching the recorded video: Suman Kumar, +91 9546754040, UID 185580, Invite Code 9A469C
  const { hash, salt } = hashPassword('123456');
  const seeded: StoreData = {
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
        hasCompletedFirstRecharge: false,
        bankDetails: null,
        collections: [],
        transactions: [],
        createdAt: '2026-11-03T06:00:00.000Z',
      },
    ],
    sessions: {},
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
  const teamMembers = store.users
    .filter((u) => u.referredByCode === user.inviteCode)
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

  app.get('/api/plans', (_req, res) => {
    res.json({ plans: PLAN_CATALOG });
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
      ? store.users.find((u) => u.inviteCode.toUpperCase() === cleanRef)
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

  app.post('/api/wallet/deposit', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const amount = Number(req.body?.amount);
    const utr = String(req.body?.utr || '').trim();
    if (!Number.isFinite(amount) || amount < 290) {
      return res.status(400).json({ error: 'Minimum recharge amount is ₹290.' });
    }
    if (amount > 500000) {
      return res.status(400).json({ error: 'Maximum single recharge is ₹5,00,000.' });
    }

    const rounded = Math.round(amount);
    user.rechargeBalance += rounded;
    user.totalRecharge += rounded;
    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'deposit',
      title: 'Wallet Recharge',
      amount: rounded,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta: utr ? `UTR: ${utr}` : 'Instant UPI Recharge',
    });

    // Credit 70% direct referral commission on first recharge
    if (!user.hasCompletedFirstRecharge) {
      user.hasCompletedFirstRecharge = true;
      if (user.referredByCode) {
        const referrer = store.users.find((u) => u.inviteCode === user.referredByCode);
        if (referrer) {
          const commission = Math.round(rounded * 0.7);
          referrer.withdrawableBalance += commission;
          referrer.totalIncome += commission;
          referrer.transactions.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            type: 'commission',
            title: `70% Team Commission (${user.name})`,
            amount: commission,
            status: 'Success',
            createdAt: new Date().toISOString(),
            meta: `Level 1 referral recharge ₹${rounded}`,
          });
        }
      }
    }

    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
  });

  app.post('/api/wallet/withdraw', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 200) {
      return res.status(400).json({ error: 'Minimum withdrawal amount is ₹200.' });
    }
    if (!user.bankDetails || (!user.bankDetails.accountNumber && !user.bankDetails.upiId)) {
      return res.status(400).json({ error: 'Please save your bank or UPI details in Account Information first.' });
    }
    if (amount > user.withdrawableBalance) {
      return res.status(400).json({ error: 'Insufficient withdrawable balance.' });
    }

    const rounded = Math.round(amount);
    user.withdrawableBalance -= rounded;
    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'withdraw',
      title: 'Bank Withdrawal',
      amount: -rounded,
      status: 'Processing',
      createdAt: new Date().toISOString(),
      meta: user.bankDetails.bankName || user.bankDetails.upiId,
    });

    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
  });

  app.post('/api/plans/buy', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const planId = String(req.body?.planId || '');
    const plan = PLAN_CATALOG.find((p) => p.id === planId);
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

    // Deduct from rechargeBalance first, then withdrawableBalance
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

  app.post('/api/plans/:purchaseId/claim', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const purchase = user.collections.find((c) => c.id === req.params.purchaseId);
    if (!purchase) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }
    if (purchase.daysClaimed >= purchase.totalDays) {
      return res.status(400).json({ error: 'This plan has already completed all payout cycles.' });
    }

    purchase.daysClaimed += 1;
    purchase.lastClaimedAt = new Date().toISOString();
    user.withdrawableBalance += purchase.dailyIncome;
    user.totalIncome += purchase.dailyIncome;
    user.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      type: 'income',
      title: `Daily Income · ${purchase.title}`,
      amount: purchase.dailyIncome,
      status: 'Success',
      createdAt: new Date().toISOString(),
      meta: `Day ${purchase.daysClaimed} of ${purchase.totalDays}`,
    });

    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
  });

  app.post('/api/account/bank', (req, res) => {
    const store = loadStore();
    const user = getAuthUser(req, store);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const holderName = String(req.body?.holderName || '').trim();
    const bankName = String(req.body?.bankName || '').trim();
    const accountNumber = String(req.body?.accountNumber || '').trim();
    const ifscCode = String(req.body?.ifscCode || '').trim().toUpperCase();
    const upiId = String(req.body?.upiId || '').trim();

    if (!holderName) {
      return res.status(400).json({ error: 'Account holder name is required.' });
    }
    if (!accountNumber && !upiId) {
      return res.status(400).json({ error: 'Enter either Bank Account Number or UPI ID.' });
    }

    user.bankDetails = { holderName, bankName, accountNumber, ifscCode, upiId };
    saveStore(store);
    return res.json({ user: buildUserResponse(user, store) });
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
