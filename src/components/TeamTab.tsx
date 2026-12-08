import React from 'react';
import { Copy, UserPlus, Users } from 'lucide-react';
import type { UserProfile } from '../types';

interface TeamTabProps {
  user: UserProfile;
  commissionPercent: number;
  onNotify: (msg: string) => void;
}

export const TeamTab: React.FC<TeamTabProps> = ({ user, commissionPercent, onNotify }) => {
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

  return (
    <div className="min-h-dvh bg-[#f3f7f4] pb-24">
      {/* Green Header with 2 Embedded Stat Cards */}
      <div className="green-ev-header pt-4 pb-6 px-3.5 rounded-b-[28px] shadow-sm">
        <h1 className="text-white font-bold text-[18px] text-center tracking-tight mb-5">
          My Team
        </h1>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-[20px] px-4 py-4 shadow-sm">
            <div className="text-[11px] font-bold tracking-[0.06em] text-[#6b7280] uppercase">
              TEAM RECHARGE
            </div>
            <div className="text-[26px] font-extrabold text-[#111827] mt-1.5 tabular-nums">
              ₹{user.team.totalRecharge.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="bg-white rounded-[20px] px-4 py-4 shadow-sm">
            <div className="text-[11px] font-bold tracking-[0.06em] text-[#6b7280] uppercase">
              TEAM SIZE
            </div>
            <div className="text-[26px] font-extrabold text-[#111827] mt-1.5 tabular-nums">
              {user.team.size}
            </div>
          </div>
        </div>
      </div>

      {/* Invite Code Card + Level 1 Team Card */}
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
                {commissionPercent}% commission · {user.team.size} {user.team.size === 1 ? 'member' : 'members'}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[11px] font-bold tracking-wider text-white/85 uppercase">
              RECHARGE
            </div>
            <div className="text-[22px] font-extrabold tabular-nums mt-0.5">
              ₹{user.team.totalRecharge.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Team Members List or Empty State */}
        {user.team.members.length === 0 ? (
          <div className="pt-14 pb-8 flex flex-col items-center justify-center text-center">
            <Users className="w-16 h-16 text-[#9ca3af]/65" strokeWidth={1.4} />
            <p className="text-[#6b7280] text-[15px] font-medium mt-3">No team members yet</p>
          </div>
        ) : (
          <div className="bg-white rounded-[22px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] divide-y divide-gray-100 overflow-hidden">
            {user.team.members.map((member) => (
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
  );
};
