import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Copy, Gift, RefreshCw, UserPlus, Users } from 'lucide-react';
import { api } from '../api';
import type { UserProfile } from '../types';

interface TeamTabProps {
  user: UserProfile;
  commissionPercent: number;
  onUserUpdated: (user: UserProfile) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const TeamTab: React.FC<TeamTabProps> = ({
  user,
  commissionPercent,
  onUserUpdated,
  onRefresh,
  onNotify,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [requestingBonus, setRequestingBonus] = useState(false);

  // Auto-refresh team count, team recharge, and Level 1 members whenever Team tab opens
  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(user.inviteCode);
      onNotify('Invite code copied!');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = user.inviteCode;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      onNotify('Invite code copied!');
    }
  };

  const handleRequestBonus = async () => {
    setRequestingBonus(true);
    try {
      const res = await api.requestInviteBonus();
      onUserUpdated(res.user);
      onNotify('₹5,000 bonus request sent for Admin approval!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to send bonus request.');
    } finally {
      setRequestingBonus(false);
    }
  };

  const members = Array.isArray(user.team?.members) ? user.team.members : [];
  const inviteCount = typeof user.team?.size === 'number' ? user.team.size : members.length;
  const teamTotalRecharge = Number(user.team?.totalRecharge || 0);
  const depositedInviteCount = members.filter((m) => Number(m.totalRecharge || 0) > 0).length;
  const progressCount = Math.min(depositedInviteCount, 10);
  const progressPct = Math.min(100, (progressCount / 10) * 100);
  const remainingNeeded = Math.max(0, 10 - depositedInviteCount);
  const bonusStatus = user.inviteBonusStatus || 'none';

  return (
    <div className="min-h-dvh bg-[#f3f7f4] pb-24">
      {/* Green Header with 2 Embedded Stat Cards */}
      <div className="green-ev-header pt-4 pb-6 px-3.5 rounded-b-[28px] shadow-sm">
        <div className="relative flex items-center justify-center mb-5">
          <h1 className="text-white font-bold text-[18px] text-center tracking-tight">
            My Team
          </h1>
          <button
            type="button"
            onClick={handleManualRefresh}
            aria-label="Refresh team data"
            className="absolute right-0 w-9 h-9 rounded-full bg-white/18 hover:bg-white/25 text-white flex items-center justify-center transition"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={2.2} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-[20px] px-4 py-4 shadow-sm">
            <div className="text-[11px] font-bold tracking-[0.06em] text-[#6b7280] uppercase">
              TEAM RECHARGE
            </div>
            <div className="text-[26px] font-extrabold text-[#111827] mt-1.5 tabular-nums">
              ₹{teamTotalRecharge.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="bg-white rounded-[20px] px-4 py-4 shadow-sm">
            <div className="text-[11px] font-bold tracking-[0.06em] text-[#6b7280] uppercase">
              TEAM SIZE
            </div>
            <div className="text-[26px] font-extrabold text-[#111827] mt-1.5 tabular-nums">
              {inviteCount}
            </div>
          </div>
        </div>
      </div>

      {/* Invite Code Card + Level 1 Team Card + ₹5,000 Extra Bonus + Members */}
      <div className="px-3.5 pt-4 space-y-3.5">
        <div className="bg-white rounded-[20px] p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#149e23] text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-wider text-[#6b7280] uppercase">
                YOUR INVITE CODE
              </div>
              <div className="text-[17px] font-extrabold text-[#111827] tracking-wider tabular-nums">
                {user.inviteCode}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="bg-[#149e23] hover:bg-[#0f891d] active:scale-95 text-white font-bold text-[14px] px-4 py-2.5 rounded-2xl flex items-center gap-1.5 transition shrink-0"
          >
            <Copy className="w-4 h-4" strokeWidth={2.2} />
            <span>Copy</span>
          </button>
        </div>

        {/* Level 1 Team Gradient Banner */}
        <div className="green-ev-card-gradient rounded-[22px] p-4.5 text-white shadow-[0_8px_24px_rgba(20,158,35,0.22)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6 text-white" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="text-[17px] font-extrabold leading-snug">Level 1 Team</div>
              <div className="text-[12.5px] text-white/90 mt-0.5 tabular-nums">
                {commissionPercent}% commission · {inviteCount} {inviteCount === 1 ? 'member' : 'members'}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[11px] font-bold tracking-wider text-white/85 uppercase">
              RECHARGE
            </div>
            <div className="text-[22px] font-extrabold tabular-nums mt-0.5">
              ₹{teamTotalRecharge.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* ₹5,000 Extra Invite Bonus Card (Below Level 1 Team — Only Deposited Members Count) */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_3px_14px_rgba(20,158,35,0.08)] border border-[#149e23]/20 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#eaf8ea] text-[#149e23] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-extrabold text-[#149e23]">
                  ₹5,000 Extra Invite Bonus
                </h2>
                <span className="text-[12px] font-extrabold text-[#111827] tabular-nums shrink-0">
                  {progressCount}/10 Friends
                </span>
              </div>
              <p className="text-[13px] text-[#374151] leading-relaxed mt-1 font-medium">
                10 दोस्तों को इनवाइट करें और पाएं ₹5,000 का एक्स्ट्रा बोनस, जिसे आप सीधे निकाल
                (विथड्रॉ) सकते हैं! अपनी कमाई बढ़ाने के लिए अभी अपने दोस्तों को इनवाइट करना शुरू
                करें।
              </p>
            </div>
          </div>

          {/* Milestone Progress Bar (Only Deposited Members) */}
          <div className="space-y-1.5">
            <div className="w-full h-2.5 rounded-full bg-[#e8f4e8] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#149e23] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#6b7280] font-medium">
              <span className="shrink-0">Deposited invites: {depositedInviteCount}/10</span>
              <span className="text-right">The balance will be added after admin approval.</span>
            </div>
          </div>

          {/* Bonus Action / Status (Never Auto-Credited) */}
          {bonusStatus === 'approved' ? (
            <div className="rounded-xl bg-[#eaf8ea] border border-[#149e23]/25 px-3.5 py-2.5 flex items-center gap-2 text-[#149e23] text-[13px] font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>₹5,000 Bonus Approved &amp; Added to Withdrawable Balance!</span>
            </div>
          ) : bonusStatus === 'pending' ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center gap-2 text-amber-800 text-[12.5px] font-bold">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Bonus request submitted · The balance will be added after admin approval.</span>
            </div>
          ) : depositedInviteCount >= 10 ? (
            <button
              type="button"
              disabled={requestingBonus}
              onClick={handleRequestBonus}
              className="w-full h-[46px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[14px] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Gift className="w-4 h-4" />
              <span>
                {requestingBonus ? 'Sending Request...' : 'Request ₹5,000 Bonus (Admin Approval)'}
              </span>
            </button>
          ) : (
            <div className="rounded-xl bg-[#f4f8f4] px-3.5 py-2 text-[12px] text-[#4b5563] font-semibold text-center">
              Invite {remainingNeeded} more {remainingNeeded === 1 ? 'friend' : 'friends'} to claim
              your ₹5,000 bonus!
            </div>
          )}
        </div>

        {/* Level 1 Members List */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-[12px] font-bold tracking-[0.08em] text-[#6b7280] uppercase">
              LEVEL 1 MEMBERS ({inviteCount})
            </h2>
            <span className="text-[12px] font-bold text-[#149e23] tabular-nums">
              Total: ₹{teamTotalRecharge.toLocaleString('en-IN')}
            </span>
          </div>

          {members.length === 0 ? (
            <div className="bg-white rounded-[22px] py-10 px-4 flex flex-col items-center justify-center text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
              <Users className="w-14 h-14 text-[#9ca3af]/65" strokeWidth={1.4} />
              <p className="text-[#6b7280] text-[14.5px] font-medium mt-2.5">No Level 1 members yet</p>
              <p className="text-[#9ca3af] text-[12px] mt-1">
                Apna invite link share karein — har new invite yahan count hoga.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-[22px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] divide-y divide-gray-100 overflow-hidden">
              {members.map((member) => (
                <div key={member.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#111827] truncate">{member.name}</div>
                    <div className="text-[12px] text-[#6b7280] tabular-nums mt-0.5">
                      {member.phoneMasked} · UID {member.uid}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[15px] font-extrabold text-[#149e23] tabular-nums">
                      ₹{member.totalRecharge.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-[#6b7280]">Recharge</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
