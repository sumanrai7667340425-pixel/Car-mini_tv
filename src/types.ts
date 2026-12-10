export interface BankDetails {
  holderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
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
  status: 'Success' | 'Processing' | 'Rejected';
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
  blocked?: boolean;
  inviteBonusStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  inviteBonusRequestedAt?: string | null;
  bankDetails: BankDetails | null;
  collections: PlanPurchase[];
  transactions: TransactionRecord[];
  createdAt?: string;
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
  active?: boolean;
}

export interface SiteSettings {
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

export interface PendingOrderRecord {
  merchantOrderNo: string;
  gatewayOrderNo: string;
  userId: string;
  userName?: string;
  userPhone?: string;
  amount: number;
  status: 'pending' | 'success';
  createdAt: string;
}

export interface AdminDashboardData {
  settings: SiteSettings;
  plans: PlanItem[];
  users: UserProfile[];
  pendingOrders: PendingOrderRecord[];
  stats: {
    totalUsers: number;
    totalRecharge: number;
    totalWithdrawable: number;
    pendingWithdrawalsCount: number;
    pendingOrdersCount: number;
    pendingBonusCount: number;
    activePlansCount: number;
  };
}

export type ActiveTab = 'home' | 'share' | 'team' | 'my';

export type ActiveSheet =
  | null
  | 'recharge'
  | 'withdraw'
  | 'online'
  | 'channel'
  | 'account'
  | 'transactions'
  | 'about'
  | 'download'
  | 'terms';
