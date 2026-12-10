import React, { useEffect, useState } from 'react';
import { Clock, Gift, Headphones, Landmark, Send, Wallet } from 'lucide-react';
import type { ActiveSheet, PlanItem, SiteSettings, UserProfile } from '../types';

interface HomeTabProps {
  plans: PlanItem[];
  user: UserProfile;
  settings: SiteSettings;
  claimingId: string | null;
  onOpenSheet: (sheet: ActiveSheet) => void;
  onSelectPlan: (plan: PlanItem) => void;
  onClaimPlan: (purchaseId: string) => void;
}

const CLAIM_INTERVAL_MS = 24 * 60 * 60 * 1000;

function formatCountdownMs(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export const HomeTab: React.FC<HomeTabProps> = ({
  plans,
  user,
  settings,
  claimingId,
  onOpenSheet,
  onSelectPlan,
  onClaimPlan,
}) => {
  const [category, setCategory] = useState<'daily' | 'vip'>('daily');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const visiblePlans = plans.filter((p) => p.category === category);
  const customerCareUrl = settings.customerCareUrl || 'https://t.me/Green_EV_india';
  const officialChannelUrl = settings.officialChannelUrl || 'https://t.me/+VTaItINBDsJmOTBl';

  return (
    <div className="pb-24 bg-[#f3f7f4] min-h-dvh">
      {/* Top Banner + 4 Quick Actions */}
      <div className="px-3.5 pt-3 space-y-3">
        <div className="rounded-2xl overflow-hidden shadow-[0_3px_14px_rgba(0,0,0,0.06)] bg-[#e8f4ea]">
          <img
            src="/images/home-banner.jpg"
            alt="EV Cars — Drive Clean, Drive Electric"
            className="w-full aspect-[672/286] object-cover block"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* 4 Quick Action Buttons */}
        <div className="bg-white rounded-2xl py-3 px-2 grid grid-cols-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <button
            type="button"
            onClick={() => onOpenSheet('recharge')}
            className="flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl active:bg-green-50 transition-colors"
          >
            <Wallet className="w-[23px] h-[23px] text-[#149e23]" strokeWidth={1.85} />
            <span className="text-[12px] font-medium text-[#374151]">Recharge</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSheet('withdraw')}
            className="flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl active:bg-green-50 transition-colors"
          >
            <Landmark className="w-[23px] h-[23px] text-[#149e23]" strokeWidth={1.85} />
            <span className="text-[12px] font-medium text-[#374151]">Withdraw</span>
          </button>

          <a
            href={customerCareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl active:bg-green-50 transition-colors"
          >
            <Headphones className="w-[23px] h-[23px] text-[#149e23]" strokeWidth={1.85} />
            <span className="text-[12px] font-medium text-[#374151]">Online</span>
          </a>

          <a
            href={officialChannelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl active:bg-green-50 transition-colors"
          >
            <Send className="w-[23px] h-[23px] text-[#149e23]" strokeWidth={1.85} />
            <span className="text-[12px] font-medium text-[#374151]">Channel</span>
          </a>
        </div>
      </div>

      {/* Category Tabs Bar: Daily Income | VIP-Income */}
      <div className="mt-3 bg-white grid grid-cols-2 border-b border-gray-100 sticky top-0 z-20">
        <button
          type="button"
          onClick={() => setCategory('daily')}
          className={`relative py-3.5 text-[15px] transition-colors whitespace-nowrap ${
            category === 'daily' ? 'font-bold text-[#149e23]' : 'font-semibold text-[#6b7280]'
          }`}
        >
          Daily Income
          {category === 'daily' && (
            <span className="absolute bottom-0 left-3 right-3 h-[3px] bg-[#149e23] rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setCategory('vip')}
          className={`relative py-3.5 text-[15px] transition-colors whitespace-nowrap ${
            category === 'vip' ? 'font-bold text-[#149e23]' : 'font-semibold text-[#6b7280]'
          }`}
        >
          VIP-Income
          {category === 'vip' && (
            <span className="absolute bottom-0 left-3 right-3 h-[3px] bg-[#149e23] rounded-full" />
          )}
        </button>
      </div>

      {/* Product Cards Feed */}
      <div className="px-3.5 pt-3.5 space-y-4">
        {visiblePlans.map((plan) => {
          const activePurchase = user.collections.find(
            (c) => c.planId === plan.id && c.daysClaimed < c.totalDays
          );

          const remainingMs =
            activePurchase && activePurchase.lastClaimedAt
              ? Math.max(0, Date.parse(activePurchase.lastClaimedAt) + CLAIM_INTERVAL_MS - nowMs)
              : 0;

          const canClaimNow = Boolean(activePurchase && remainingMs <= 0);
          const isClaiming = Boolean(activePurchase && claimingId === activePurchase.id);

          return (
            <div
              key={plan.id}
              className="bg-white rounded-[22px] p-4 shadow-[0_3px_14px_rgba(16,155,32,0.06)] space-y-3.5"
            >
              {/* Card Title */}
              <h3 className="text-center text-[#149e23] font-extrabold text-[15px] tracking-wide uppercase">
                {plan.title}
              </h3>

              {/* Product EV Image (ENDS IN badge removed) */}
              <div className="relative rounded-2xl overflow-hidden bg-[#e7f2e8]">
                <img
                  src="/images/product-ev.jpg"
                  alt={plan.title}
                  className="w-full aspect-[620/236] object-cover block"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* 4-Column Metrics Box */}
              <div className="bg-[#f1f9f1] rounded-2xl py-3 px-2 grid grid-cols-4 text-center">
                <div>
                  <div className="text-[#149e23] font-extrabold text-[15px] tabular-nums">
                    ₹{plan.price.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[#6b7280] text-[11.5px] font-medium mt-0.5">Price</div>
                </div>
                <div>
                  <div className="text-[#149e23] font-extrabold text-[15px] tabular-nums">
                    ₹{plan.daily.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[#6b7280] text-[11.5px] font-medium mt-0.5">Daily</div>
                </div>
                <div>
                  <div className="text-[#149e23] font-extrabold text-[15px] tabular-nums">
                    {plan.days}
                  </div>
                  <div className="text-[#6b7280] text-[11.5px] font-medium mt-0.5">Days</div>
                </div>
                <div>
                  <div className="text-[#149e23] font-extrabold text-[15px] tabular-nums">
                    ₹{plan.total.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[#6b7280] text-[11.5px] font-medium mt-0.5">Total</div>
                </div>
              </div>

              {/* Active Plan Claim / 24h Countdown OR Buy Now CTA */}
              {activePurchase ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px] px-1">
                    <span className="font-semibold text-[#374151]">
                      Active Plan · Day {activePurchase.daysClaimed}/{activePurchase.totalDays}
                    </span>
                    <span className="font-bold text-[#149e23] tabular-nums">
                      Claimed ₹{(activePurchase.daysClaimed * activePurchase.dailyIncome).toLocaleString('en-IN')}
                    </span>
                  </div>

                  {canClaimNow ? (
                    <button
                      type="button"
                      disabled={isClaiming}
                      onClick={() => onClaimPlan(activePurchase.id)}
                      className="w-full h-[48px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px] flex items-center justify-center gap-2 tabular-nums disabled:opacity-60"
                    >
                      <Gift className="w-[18px] h-[18px]" strokeWidth={2.2} />
                      <span>
                        {isClaiming
                          ? 'Claiming...'
                          : `Claim ₹${activePurchase.dailyIncome.toLocaleString('en-IN')}`}
                      </span>
                    </button>
                  ) : (
                    <div className="w-full h-[48px] rounded-2xl bg-[#eaf8ea] border border-[#149e23]/25 text-[#149e23] font-extrabold text-[15px] flex items-center justify-center gap-2 tabular-nums">
                      <Clock className="w-[18px] h-[18px]" strokeWidth={2.2} />
                      <span>Next Claim in {formatCountdownMs(remainingMs)}</span>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectPlan(plan)}
                  className="w-full h-[48px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px] tabular-nums"
                >
                  Buy now (₹{plan.price.toLocaleString('en-IN')})
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
