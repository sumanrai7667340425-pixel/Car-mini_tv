import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Headphones,
  Loader2,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { api, setPendingOrder, type WatchPaysOrderResponse } from '../api';
import type { ActiveSheet, PlanItem, SiteSettings, UserProfile } from '../types';

interface ActionSheetsProps {
  sheet: ActiveSheet;
  user: UserProfile | null;
  settings: SiteSettings;
  selectedPlan: PlanItem | null;
  onClose: () => void;
  onClosePlan: () => void;
  onSwitchSheet: (sheet: ActiveSheet) => void;
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (msg: string) => void;
}

const RECHARGE_PRESETS = [100, 290, 560, 800, 1400, 2200];

export const ActionSheets: React.FC<ActionSheetsProps> = ({
  sheet,
  user,
  settings,
  selectedPlan,
  onClose,
  onClosePlan,
  onSwitchSheet,
  onUserUpdated,
  onNotify,
}) => {
  const [depositAmount, setDepositAmount] = useState(String(settings.minRecharge || 100));
  const [paymentOrder, setPaymentOrder] = useState<WatchPaysOrderResponse | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [holderName, setHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setBusy(false);
    if (sheet === 'account' && user) {
      setHolderName(user.bankDetails?.holderName || user.name || '');
      setBankName(user.bankDetails?.bankName || '');
      setAccountNumber(user.bankDetails?.accountNumber || '');
      setIfscCode(user.bankDetails?.ifscCode || '');
    }
    if (sheet === 'recharge') {
      setPaymentOrder(null);
      setDepositAmount((prev) => (Number(prev) >= settings.minRecharge ? prev : String(settings.minRecharge)));
    }
    if (sheet === 'withdraw') {
      setWithdrawAmount('');
    }
  }, [sheet, user, settings.minRecharge]);

  useEffect(() => {
    if (selectedPlan) {
      setError('');
      setBusy(false);
    }
  }, [selectedPlan]);

  // Direct launch WatchPays payment gateway as soon as Pay Now is clicked
  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    const amt = Number(depositAmount);
    if (!Number.isFinite(amt) || amt < settings.minRecharge) {
      setError(`Minimum recharge amount is ₹${settings.minRecharge}.`);
      return;
    }

    setBusy(true);
    try {
      const order = await api.createWatchPaysOrder(amt, user.id);

      // Save pending order so returning from WatchPays automatically credits wallet on success
      setPendingOrder({
        merchant_order_no: order.merchant_order_no,
        order_no: order.order_no,
        amount: Math.round(Number(order.amount || amt)),
        userId: user.id,
        createdAt: new Date().toISOString(),
      });

      setPaymentOrder(order);

      // Immediately open WatchPays payment gateway link directly
      let isInIframe = false;
      try {
        isInIframe = window.self !== window.top;
      } catch {
        isInIframe = true;
      }

      if (!isInIframe) {
        window.location.href = order.payment_url;
      } else {
        // Inside an iframe, open directly via programmatic anchor click so WatchPays loads cleanly
        const link = document.createElement('a');
        link.href = order.payment_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open payment gateway.');
    } finally {
      setBusy(false);
    }
  };

  const withdrawalFeePercent = settings.withdrawalFeePercent ?? 25;

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const requested = Math.round(Number(withdrawAmount));
      const feeAmt = Math.round((requested * withdrawalFeePercent) / 100);
      const netAmt = Math.max(1, requested - feeAmt);
      const res = await api.withdraw(requested);
      onUserUpdated(res.user);
      onNotify(
        `Withdrawal ₹${requested.toLocaleString('en-IN')} submitted! Net ₹${netAmt.toLocaleString('en-IN')} after ${withdrawalFeePercent}% fee.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Withdrawal failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.saveBank({
        holderName,
        bankName,
        accountNumber,
        ifscCode,
      });
      onUserUpdated(res.user);
      onNotify('Bank account details saved!');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save details.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!selectedPlan) return;
    setError('');
    setBusy(true);
    try {
      const res = await api.buyPlan(selectedPlan.id);
      onUserUpdated(res.user);
      onNotify(`${selectedPlan.title} activated!`);
      onClosePlan();
    } catch (err) {
      const customErr = err as Error & { needsRecharge?: boolean; shortfall?: number };
      setError(customErr.message || 'Purchase failed.');
      if (customErr.needsRecharge && customErr.shortfall) {
        setDepositAmount(String(Math.max(settings.minRecharge, customErr.shortfall)));
      }
    } finally {
      setBusy(false);
    }
  };

  // Plan Purchase Confirmation Modal
  if (selectedPlan && user) {
    const available = user.rechargeBalance + user.withdrawableBalance;
    const canAfford = available >= selectedPlan.price;

    return (
      <div
        className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClosePlan}
      >
        <div
          className="w-full max-w-[460px] bg-white rounded-t-[28px] sm:rounded-[26px] overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="green-ev-modal-header px-5 py-4 flex items-center justify-between text-white">
            <h3 className="font-bold text-[16.5px]">{selectedPlan.title}</h3>
            <button
              type="button"
              onClick={onClosePlan}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="bg-[#f1f9f1] rounded-2xl p-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-[#6b7280] text-xs">Plan Price</div>
                <div className="text-[#149e23] font-extrabold text-lg tabular-nums">
                  ₹{selectedPlan.price.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-[#6b7280] text-xs">Daily Income</div>
                <div className="text-[#149e23] font-extrabold text-lg tabular-nums">
                  ₹{selectedPlan.daily.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-[#6b7280] text-xs">Revenue Cycle</div>
                <div className="text-[#111827] font-bold text-base tabular-nums">
                  {selectedPlan.days} Days
                </div>
              </div>
              <div>
                <div className="text-[#6b7280] text-xs">Total Return</div>
                <div className="text-[#111827] font-bold text-base tabular-nums">
                  ₹{selectedPlan.total.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm px-1">
              <span className="text-[#6b7280]">Available Balance</span>
              <span className="font-bold text-[#111827] tabular-nums">
                ₹{available.toLocaleString('en-IN')}
              </span>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-3.5 py-2.5 rounded-xl">
                {error}
              </div>
            )}

            {canAfford ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmPurchase}
                className="w-full h-[50px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px]"
              >
                {busy ? 'Processing...' : `Buy now (₹${selectedPlan.price.toLocaleString('en-IN')})`}
              </button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                  You need ₹{(selectedPlan.price - available).toLocaleString('en-IN')} more to buy this plan.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDepositAmount(String(Math.max(settings.minRecharge, selectedPlan.price - available)));
                    onClosePlan();
                    onSwitchSheet('recharge');
                  }}
                  className="w-full h-[50px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px]"
                >
                  Recharge Now
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!sheet) return null;

  const sheetTitle: Record<Exclude<ActiveSheet, null>, string> = {
    recharge: 'Recharge Wallet',
    withdraw: 'Withdraw Funds',
    online: 'Customer Care',
    channel: 'Official Channel',
    account: 'Account Information',
    transactions: 'Transaction Details',
    about: `About ${settings.siteName}`,
    download: 'Download App',
    terms: 'Terms & Conditions',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] max-h-[88dvh] bg-white rounded-t-[28px] sm:rounded-[26px] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="green-ev-modal-header px-5 py-4 flex items-center justify-between text-white shrink-0">
          <h3 className="font-bold text-[16.5px]">{sheetTitle[sheet]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* RECHARGE (Direct WatchPays Redirect + Auto-Credit Status) */}
          {sheet === 'recharge' && user && (
            paymentOrder ? (
              <div className="space-y-4">
                <div className="bg-[#f1f9f1] rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#6b7280]">
                    <span>WatchPays Order</span>
                    <span className="font-bold text-[#111827] tabular-nums">
                      {paymentOrder.order_no || paymentOrder.merchant_order_no}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#6b7280]">Amount</span>
                    <span className="text-2xl font-extrabold text-[#149e23] tabular-nums">
                      ₹{Number(paymentOrder.amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-xs text-[#149e23] font-semibold">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Waiting for payment confirmation — wallet credits automatically on success.</span>
                  </div>
                </div>

                <a
                  href={paymentOrder.payment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-[52px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px] flex items-center justify-center gap-2"
                >
                  <span>Open Payment Gateway</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => setPaymentOrder(null)}
                  className="w-full h-11 rounded-xl bg-gray-100 text-[#374151] font-bold text-xs"
                >
                  Change Amount
                </button>
              </div>
            ) : (
              <form onSubmit={handleDeposit} className="space-y-4">
                <div className="bg-[#f1f9f1] rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[#6b7280] font-medium">Recharge Balance</div>
                    <div className="text-2xl font-extrabold text-[#149e23] tabular-nums">
                      ₹{user.rechargeBalance.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <Wallet className="w-8 h-8 text-[#149e23]/80" />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#6b7280] uppercase tracking-wider mb-2">
                    Select Amount (Min ₹{settings.minRecharge})
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {RECHARGE_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setDepositAmount(String(amt))}
                        className={`h-11 rounded-xl font-bold text-sm tabular-nums border transition ${
                          Number(depositAmount) === amt
                            ? 'bg-[#149e23] text-white border-[#149e23]'
                            : 'bg-[#f4f8f4] text-[#111827] border-gray-200 hover:border-[#149e23]'
                        }`}
                      >
                        ₹{amt.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#6b7280] uppercase tracking-wider mb-1.5">
                    Custom Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={settings.minRecharge}
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="w-full h-12 rounded-xl bg-[#f1f5f1] px-4 text-[15px] font-bold text-[#111827] outline-none focus:ring-2 focus:ring-[#149e23]/40 tabular-nums"
                    required
                  />
                </div>

                {error && (
                  <div className="bg-red-50 text-red-700 text-xs font-medium px-3.5 py-2.5 rounded-xl">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-[50px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px]"
                >
                  {busy
                    ? 'Redirecting to Payment Gateway...'
                    : `Pay Now (₹${Number(depositAmount || 0).toLocaleString('en-IN')})`}
                </button>
              </form>
            )
          )}

          {/* WITHDRAW */}
          {sheet === 'withdraw' && user && (() => {
            const enteredAmt = Math.max(0, Math.round(Number(withdrawAmount) || 0));
            const feeAmt = Math.round((enteredAmt * withdrawalFeePercent) / 100);
            const netPayout = Math.max(0, enteredAmt - feeAmt);

            return (
              <form onSubmit={handleWithdraw} className="space-y-4">
                <div className="bg-[#f1f9f1] rounded-2xl p-4 space-y-1">
                  <div className="text-xs text-[#6b7280] font-medium">Withdrawable Balance</div>
                  <div className="text-3xl font-extrabold text-[#149e23] tabular-nums">
                    ₹{user.withdrawableBalance.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-[#6b7280] pt-1">
                    Minimum ₹{settings.minWithdrawal} · Withdrawal Fee: <span className="font-bold text-[#149e23]">{withdrawalFeePercent}%</span> · {settings.withdrawalTime}
                  </div>
                </div>

                {user.bankDetails && user.bankDetails.accountNumber && user.bankDetails.ifscCode ? (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 flex items-center justify-between gap-2">
                    <div className="text-xs space-y-0.5 min-w-0">
                      <div className="font-bold text-[#111827] truncate">{user.bankDetails.holderName}</div>
                      <div className="text-[#6b7280] truncate">
                        {user.bankDetails.bankName} · {user.bankDetails.accountNumber} ({user.bankDetails.ifscCode})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSwitchSheet('account')}
                      className="text-xs font-bold text-[#149e23] shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSwitchSheet('account')}
                    className="w-full p-3.5 rounded-xl border border-dashed border-[#149e23] bg-[#f4fbf4] text-[#149e23] font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Add Bank Account Details First</span>
                  </button>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#6b7280] uppercase tracking-wider mb-1.5">
                    Withdrawal Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={settings.minWithdrawal}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder={`Enter amount (min ₹${settings.minWithdrawal})`}
                    className="w-full h-12 rounded-xl bg-[#f1f5f1] px-4 text-[15px] font-bold text-[#111827] outline-none focus:ring-2 focus:ring-[#149e23]/40 tabular-nums"
                    required
                  />
                </div>

                {enteredAmt > 0 && (
                  <div className="bg-[#f7faf7] border border-[#149e23]/15 rounded-xl p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[#4b5563]">
                      <span>Withdrawal Amount</span>
                      <span className="font-bold text-[#111827] tabular-nums">
                        ₹{enteredAmt.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#4b5563]">
                      <span>Withdrawal Fee ({withdrawalFeePercent}%)</span>
                      <span className="font-bold text-red-600 tabular-nums">
                        -₹{feeAmt.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="pt-1.5 border-t border-gray-200 flex items-center justify-between">
                      <span className="font-bold text-[#111827]">Net Payable to Bank</span>
                      <span className="text-sm font-extrabold text-[#149e23] tabular-nums">
                        ₹{netPayout.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="bg-red-50 text-red-700 text-xs font-medium px-3.5 py-2.5 rounded-xl">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-[50px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px]"
                >
                  {busy ? 'Submitting...' : 'Submit Withdrawal'}
                </button>
              </form>
            );
          })()}

          {/* ACCOUNT INFORMATION */}
          {sheet === 'account' && user && (
            <form onSubmit={handleSaveBank} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#6b7280] mb-1">Account Holder Name</label>
                <input
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  placeholder="Full name as per bank"
                  required
                  className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none focus:ring-2 focus:ring-[#149e23]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6b7280] mb-1">Bank Name</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC Bank"
                  required
                  className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none focus:ring-2 focus:ring-[#149e23]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6b7280] mb-1">Bank Account Number</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter account number"
                  required
                  className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm outline-none focus:ring-2 focus:ring-[#149e23]/40 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6b7280] mb-1">IFSC Code</label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))}
                  placeholder="e.g. HDFC0001234"
                  required
                  maxLength={11}
                  className="w-full h-11 rounded-xl bg-[#f1f5f1] px-3.5 text-sm uppercase outline-none focus:ring-2 focus:ring-[#149e23]/40"
                />
              </div>

              {error && (
                <div className="bg-red-50 text-red-700 text-xs font-medium px-3.5 py-2.5 rounded-xl">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-[48px] rounded-2xl green-ev-btn text-white font-bold text-[15px]"
              >
                {busy ? 'Saving...' : 'Save Account Details'}
              </button>
            </form>
          )}

          {/* TRANSACTION DETAILS */}
          {sheet === 'transactions' && user && (
            <div className="space-y-2.5">
              {user.transactions.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#6b7280]">
                  No transactions recorded yet.
                </div>
              ) : (
                user.transactions.map((tx) => {
                  const isPositive = tx.amount >= 0;
                  return (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded-2xl bg-[#f7faf7] border border-gray-100 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isPositive ? 'bg-green-100 text-[#149e23]' : 'bg-orange-100 text-orange-600'
                          }`}
                        >
                          {isPositive ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#111827] truncate">{tx.title}</div>
                          <div className="text-[11px] text-[#6b7280] truncate">
                            {tx.meta ? `${tx.meta} · ` : ''}
                            {new Date(tx.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`text-sm font-extrabold tabular-nums ${
                            isPositive ? 'text-[#149e23]' : 'text-[#111827]'
                          }`}
                        >
                          {isPositive ? '+' : '-'}₹{Math.abs(tx.amount).toLocaleString('en-IN')}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            tx.status === 'Rejected'
                              ? 'text-red-600'
                              : tx.status === 'Processing'
                                ? 'text-amber-600'
                                : 'text-[#6b7280]'
                          }`}
                        >
                          {tx.status}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* CUSTOMER CARE / ONLINE SUPPORT */}
          {sheet === 'online' && (
            <div className="space-y-4">
              <div className="bg-[#f1f9f1] rounded-2xl p-4 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#149e23] text-white flex items-center justify-center shrink-0">
                  <Headphones className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-bold text-[#111827] text-[15px]">{settings.siteName} Customer Care</div>
                  <div className="text-xs text-[#6b7280]">Available daily · {settings.supportHours}</div>
                </div>
              </div>
              <div className="space-y-3 text-sm text-[#374151]">
                <p>For recharge verification, bank updates, or withdrawal queries, contact our support team directly.</p>
                <div className="bg-gray-50 rounded-xl p-3 flex items-center justify-between">
                  <span className="font-semibold text-xs text-[#111827]">{settings.customerCareHandle}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(settings.customerCareHandle).catch(() => {});
                      onNotify('Customer Care handle copied!');
                    }}
                    className="text-xs font-bold text-[#149e23] flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
                {settings.customerCareUrl && (
                  <a
                    href={settings.customerCareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-[48px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <Headphones className="w-4 h-4" />
                    <span>Contact Customer Care</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* OFFICIAL CHANNEL */}
          {sheet === 'channel' && (
            <div className="space-y-4">
              <div className="green-ev-card-gradient rounded-2xl p-4 text-white flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <Send className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-bold text-[16px]">{settings.siteName} Official Channel</div>
                  <div className="text-xs text-white/90">Daily payouts, limited offers &amp; news</div>
                </div>
              </div>
              <p className="text-sm text-[#4b5563] leading-relaxed">
                Stay updated on new EV charging station launches, limited-time high-yield plans, and withdrawal announcements.
              </p>
              <a
                href={settings.officialChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-[48px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>Join Official Channel</span>
              </a>
            </div>
          )}

          {/* ABOUT US (Launch Date & Midnight removed) */}
          {sheet === 'about' && (
            <div className="space-y-3.5 text-sm text-[#374151] leading-relaxed">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#eaf8ea] p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src="/images/green-ev-logo.png"
                    alt={settings.siteName}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <div className="font-extrabold text-[#111827] text-base">{settings.siteName}</div>
                  <div className="text-xs text-[#149e23] font-semibold">Drive Clean, Drive Electric</div>
                </div>
              </div>
              <p>
                {settings.siteName} operates fast electric vehicle charging infrastructure designed for zero-emission mobility, lower running costs, and high efficiency across urban hubs.
              </p>
              <div className="bg-[#f1f9f1] rounded-2xl p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6b7280]">Minimum Recharge</span>
                  <span className="font-bold text-[#149e23]">₹{settings.minRecharge}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6b7280]">Minimum Withdrawal</span>
                  <span className="font-bold text-[#149e23]">₹{settings.minWithdrawal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6b7280]">Withdrawal Fee</span>
                  <span className="font-bold text-[#149e23]">{withdrawalFeePercent}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6b7280]">Direct Team Reward</span>
                  <span className="font-bold text-[#149e23]">{settings.teamCommissionPercent}% Commission</span>
                </div>
              </div>
            </div>
          )}

          {/* DOWNLOAD APP */}
          {sheet === 'download' && (
            <div className="space-y-4">
              <div className="bg-[#f1f9f1] rounded-2xl p-4 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#149e23] text-white flex items-center justify-center shrink-0">
                  <Download className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-bold text-[#111827]">Install {settings.siteName}</div>
                  <div className="text-xs text-[#6b7280]">Quick home-screen access on Android &amp; iOS</div>
                </div>
              </div>
              <ol className="space-y-2.5 text-sm text-[#374151]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#149e23] mt-0.5 shrink-0" />
                  <span>Open your browser menu (three dots in Chrome or Share icon in Safari).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#149e23] mt-0.5 shrink-0" />
                  <span>Tap &ldquo;Add to Home screen&rdquo; or &ldquo;Install app&rdquo;.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#149e23] mt-0.5 shrink-0" />
                  <span>Launch {settings.siteName} directly from your home screen anytime.</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => {
                  onNotify(`Use your browser menu → Add to Home screen to install ${settings.siteName}.`);
                  onClose();
                }}
                className="w-full h-[48px] rounded-2xl green-ev-btn text-white font-bold text-sm"
              >
                Got it
              </button>
            </div>
          )}

          {/* TERMS & CONDITIONS */}
          {sheet === 'terms' && (
            <div className="space-y-3 text-sm text-[#374151] leading-relaxed">
              <div className="flex items-center gap-2 text-[#149e23] font-bold">
                <ShieldCheck className="w-5 h-5" />
                <span>{settings.siteName} Member Agreement</span>
              </div>
              <p>
                1. Members must register with a valid 10-digit Indian mobile number (+91) and keep their login credentials secure.
              </p>
              <p>
                2. Minimum recharge is ₹{settings.minRecharge} and minimum withdrawal is ₹{settings.minWithdrawal} ({withdrawalFeePercent}% withdrawal fee applies). Withdrawals are processed daily between {settings.withdrawalTime}.
              </p>
              <p>
                3. Direct referral rewards of {settings.teamCommissionPercent}% are credited automatically to your withdrawable balance after your invited friend completes their first recharge.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-[46px] rounded-2xl green-ev-btn text-white font-bold text-sm mt-2"
              >
                I Understand
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
