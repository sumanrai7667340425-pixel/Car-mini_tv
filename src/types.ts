export interface BankDetails {
  holderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
}

export interface PlanPurchase {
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

export interface TransactionRecord {
  id: string;
  type: 'deposit' | 'withdraw' | 'purchase' | 'income' | 'commission';
  title: string;
  amount: number;
  status: 'Success' | 'Processing';
  createdAt: string;
  meta?: string;
}

export interface TeamMember {
  id: string;
  uid: string;
  name: string;
  phoneMasked: string;
  totalRecharge: number;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  uid: string;
  name: string;
  phone: string;
  inviteCode: string;
  withdrawableBalance: number;
  rechargeBalance: number;
  totalRecharge: number;
  totalIncome: number;
  fixedIncome: number;
  bankDetails: BankDetails | null;
  collections: PlanPurchase[];
  transactions: TransactionRecord[];
  team: {
    size: number;
    totalRecharge: number;
    members: TeamMember[];
  };
}

export interface PlanItem {
  id: string;
  title: string;
  category: 'daily' | 'vip';
  price: number;
  daily: number;
  days: number;
  total: number;
  isLimited?: boolean;
}

export type ActiveTab = 'home' | 'share' | 'team' | 'my';

export type ActiveSheet =
  | null
  | 'recharge'
  | 'withdraw'
  | 'online'
  | 'channel'
  | 'account'
  | 'collections'
  | 'transactions'
  | 'about'
  | 'download'
  | 'terms';
