import React from 'react';
import {
  ChevronRight,
  CreditCard,
  FileText,
  Headphones,
  Info,
  LogOut,
  Smartphone,
  Zap,
} from 'lucide-react';
import type { ActiveSheet, SiteSettings, UserProfile } from '../types';

interface MyTabProps {
  user: UserProfile;
  settings: SiteSettings;
  onOpenSheet: (sheet: ActiveSheet) => void;
  onLogout: () => void;
}

export const MyTab: React.FC<MyTabProps> = ({ user, settings, onOpenSheet, onLogout }) => {
  const customerCareUrl = settings.customerCareUrl || 'https://t.me/Green_EV_india';
  const customerCareHandle = settings.customerCareHandle || '@Green_EV_india';

  const quickActions: Array<{
    key: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    href?: string;
    onClick?: () => void;
  }> = [
    {
      key: 'account',
      title: 'Account Information',
      subtitle: 'Bank and account details',
      icon: <CreditCard className="w-5 h-5 text-[#149e23]" strokeWidth={2} />,
      onClick: () => onOpenSheet('account'),
    },
    {
      key: 'customer-care',
      title: 'Customer Care',
      subtitle: `${customerCareHandle} · Telegram Chat`,
      icon: <Headphones className="w-5 h-5 text-[#149e23]" strokeWidth={2} />,
      href: customerCareUrl,
    },
    {
      key: 'transactions',
      title: 'Transaction Details',
      subtitle: 'Track your transaction history',
      icon: <FileText className="w-5 h-5 text-[#149e23]" strokeWidth={2} />,
      onClick: () => onOpenSheet('transactions'),
    },
    {
      key: 'about',
      title: 'About Us',
      subtitle: 'Company information and policies',
      icon: <Info className="w-5 h-5 text-[#149e23]" strokeWidth={2} />,
      onClick: () => onOpenSheet('about'),
    },
    {
      key: 'download',
      title: 'Download App',
      subtitle: 'Install Green EV on your device',
      icon: <Smartphone className="w-5 h-5 text-[#149e23]" strokeWidth={2} />,
      onClick: () => onOpenSheet('download'),
    },
    {
      key: 'logout',
      title: 'Logout',
      subtitle: 'Log out of your account',
      icon: <LogOut className="w-5 h-5 text-[#149e23]" strokeWidth={2} />,
      onClick: onLogout,
    },
  ];

  return (
    <div className="min-h-dvh bg-[#f3f7f4] pb-24">
      {/* Top Green Gradient Profile Header (top-right exit button removed as requested) */}
      <div className="green-ev-header pt-5 pb-16 px-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-[58px] h-[58px] rounded-full bg-white p-1.5 shadow-md flex items-center justify-center shrink-0">
            <img
              src="/images/green-ev-logo.png"
              alt="Green EV Profile"
              className="w-full h-full object-contain rounded-full"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-white font-extrabold text-[20px] leading-tight truncate">
              {user.name}
            </h1>
            <p className="text-white/90 text-[13.5px] font-medium mt-0.5 tabular-nums">
              UID: {user.uid}
            </p>
          </div>
        </div>
      </div>

      {/* Overlapping Wallet Card (Pay pill removed as requested) */}
      <div className="px-3.5 -mt-11 relative z-10">
        <div className="bg-white rounded-[24px] p-5 shadow-[0_8px_28px_rgba(16,155,32,0.08)]">
          {/* Top Balance Row */}
          <div>
            <div className="text-[11.5px] font-bold tracking-[0.08em] text-[#6b7280] uppercase">
              WITHDRAWABLE BALANCE
            </div>
            <div className="text-[32px] leading-tight font-extrabold text-[#149e23] mt-1 tabular-nums">
              ₹{user.withdrawableBalance.toLocaleString('en-IN')}
            </div>
          </div>

          {/* Animated Deposit & Withdraw Buttons */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onOpenSheet('recharge')}
              className="h-[48px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px] flex items-center justify-center gap-1.5"
            >
              <Zap className="w-[18px] h-[18px] fill-current" strokeWidth={2} />
              <span>Deposit</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenSheet('withdraw')}
              className="h-[48px] rounded-2xl bg-[#e7f7e7] hover:bg-[#d8f1d8] btn-soft-animated text-[#149e23] font-bold text-[15px] flex items-center justify-center"
            >
              Withdraw
            </button>
          </div>

          {/* 3-Column Wallet Stats */}
          <div className="mt-5 pt-4 border-t border-gray-100 grid grid-cols-3 text-center">
            <div>
              <div className="text-[16px] font-extrabold text-[#111827] tabular-nums">
                ₹{user.totalRecharge.toLocaleString('en-IN')}
              </div>
              <div className="text-[10.5px] font-bold tracking-wider text-[#6b7280] uppercase mt-1">
                RECHARGE
              </div>
            </div>
            <div>
              <div className="text-[16px] font-extrabold text-[#111827] tabular-nums">
                ₹{user.totalIncome.toLocaleString('en-IN')}
              </div>
              <div className="text-[10.5px] font-bold tracking-wider text-[#6b7280] uppercase mt-1">
                TOTAL INCOME
              </div>
            </div>
            <div>
              <div className="text-[16px] font-extrabold text-[#111827] tabular-nums">
                ₹{user.fixedIncome.toLocaleString('en-IN')}
              </div>
              <div className="text-[10.5px] font-bold tracking-wider text-[#6b7280] uppercase mt-1">
                FIXED INCOME
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions List */}
        <div className="mt-6">
          <h2 className="text-[17px] font-extrabold text-[#111827] mb-3 ml-1">Quick Actions</h2>

          <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] divide-y divide-gray-100 overflow-hidden">
            {quickActions.map((item) => {
              const rowClass =
                'w-full px-4 py-3.5 flex items-center justify-between gap-3.5 text-left active:bg-green-50/60 hover:bg-gray-50/70 transition-colors';
              const content = (
                <>
                  <div className="w-11 h-11 rounded-2xl bg-[#eaf8ea] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-[#111827] leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[12.5px] text-[#6b7280] leading-snug mt-0.5 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#9ca3af] shrink-0" strokeWidth={2} />
                </>
              );

              if (item.href) {
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={rowClass}
                  >
                    {content}
                  </a>
                );
              }

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  className={rowClass}
                >
                  {content}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
