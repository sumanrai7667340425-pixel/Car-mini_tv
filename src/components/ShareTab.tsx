import React from 'react';
import { Copy, Link2, Share2 } from 'lucide-react';
import type { UserProfile } from '../types';

interface ShareTabProps {
  user: UserProfile;
  commissionPercent: number;
  onNotify: (msg: string) => void;
}

export const ShareTab: React.FC<ShareTabProps> = ({ user, commissionPercent, onNotify }) => {
  const inviteLink = `${window.location.origin}/?ref=${user.inviteCode}`;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied!`);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      onNotify(`${label} copied!`);
    }
  };

  const handleShareNow = async () => {
    const shareMessage = `Join Green EV and earn daily income! Use my invite code ${user.inviteCode}: ${inviteLink}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Green EV — Invite Friends',
          text: shareMessage,
          url: inviteLink,
        });
        return;
      } catch {
        // user dismissed or unsupported; fall back to copy
      }
    }
    await copyText(inviteLink, 'Invite link');
  };

  return (
    <div className="min-h-dvh bg-[#f3f7f4] pb-24">
      {/* Top Green Header */}
      <header className="green-ev-header h-[56px] flex items-center justify-center sticky top-0 z-20 shadow-sm">
        <h1 className="text-white font-bold text-[18px] tracking-tight">Share</h1>
      </header>

      <div className="px-3.5 pt-4 space-y-5">
        {/* Promo Hero Banner Card */}
        <div className="rounded-[24px] overflow-hidden shadow-[0_8px_24px_rgba(16,155,32,0.14)] bg-white">
          <img
            src="/images/ev-station.jpg"
            alt="Green EV Charging Hub"
            className="w-full aspect-[670/288] object-cover block"
            referrerPolicy="no-referrer"
          />
          <div className="green-ev-card-gradient px-5 py-5 text-white">
            <p className="text-[11px] font-bold tracking-[0.12em] text-white/90 uppercase">
              DIRECT REFERRAL COMMISSION
            </p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-[42px] leading-none font-extrabold tabular-nums">
                {commissionPercent}%
              </span>
              <span className="text-[18px] font-semibold text-white/95">per invite</span>
            </div>
            <p className="text-[13.5px] leading-relaxed text-white/95 mt-3">
              Share your link. When a friend joins and completes a recharge, your {commissionPercent}% commission is
              credited automatically to your withdrawable balance.
            </p>
          </div>
        </div>

        {/* YOUR INVITE Section */}
        <div>
          <h2 className="text-[12px] font-bold tracking-[0.1em] text-[#6b7280] uppercase mb-2.5 ml-1">
            YOUR INVITE
          </h2>

          <div className="bg-white rounded-[22px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] divide-y divide-gray-100">
            {/* Invite Link Row */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#eaf8ea] flex items-center justify-center text-[#149e23] shrink-0">
                <Link2 className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold tracking-wider text-[#6b7280] uppercase">
                  INVITE LINK
                </div>
                <div className="text-[13.5px] font-semibold text-[#111827] break-all leading-snug mt-0.5">
                  {inviteLink}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(inviteLink, 'Invite link')}
                className="bg-[#149e23] hover:bg-[#0f8a1d] active:scale-95 text-white font-bold text-[13.5px] px-4 py-2.5 rounded-xl transition shrink-0"
              >
                Copy
              </button>
            </div>

            {/* Invite Code Row */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#eaf8ea] flex items-center justify-center text-[#149e23] shrink-0">
                <Copy className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold tracking-wider text-[#6b7280] uppercase">
                  INVITE CODE
                </div>
                <div className="text-[18px] font-extrabold text-[#111827] tracking-wider mt-0.5 tabular-nums">
                  {user.inviteCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(user.inviteCode, 'Invite code')}
                className="bg-[#149e23] hover:bg-[#0f8a1d] active:scale-95 text-white font-bold text-[13.5px] px-4 py-2.5 rounded-xl transition shrink-0"
              >
                Copy
              </button>
            </div>
          </div>

          {/* Share Now / Copy Link Buttons */}
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleShareNow}
              className="h-[48px] rounded-2xl green-ev-btn text-white font-bold text-[14.5px] flex items-center justify-center gap-2 transition-transform"
            >
              <Share2 className="w-[18px] h-[18px]" strokeWidth={2.2} />
              <span>Share now</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(inviteLink, 'Invite link')}
              className="h-[48px] rounded-2xl bg-white border-[1.5px] border-[#149e23] text-[#149e23] font-bold text-[14.5px] flex items-center justify-center gap-2 active:bg-green-50 transition-colors"
            >
              <Copy className="w-[18px] h-[18px]" strokeWidth={2.2} />
              <span>Copy link</span>
            </button>
          </div>
        </div>

        {/* HOW IT WORKS Section */}
        <div className="pt-1">
          <h2 className="text-[12px] font-bold tracking-[0.1em] text-[#6b7280] uppercase mb-3 ml-1">
            HOW IT WORKS
          </h2>

          <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#eaf8ea] border-[1.5px] border-[#149e23] text-[#149e23] font-bold text-[15px] flex items-center justify-center shrink-0">
                1
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#111827]">Send your link</h3>
                <p className="text-[13px] text-[#6b7280] leading-relaxed mt-0.5">
                  Copy the link above and share it on WhatsApp, Telegram or anywhere else.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#eaf8ea] border-[1.5px] border-[#149e23] text-[#149e23] font-bold text-[15px] flex items-center justify-center shrink-0">
                2
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#111827]">Friend signs up</h3>
                <p className="text-[13px] text-[#6b7280] leading-relaxed mt-0.5">
                  They register using your link, so they are added to your team automatically.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-full bg-[#eaf8ea] border-[1.5px] border-[#149e23] text-[#149e23] font-bold text-[15px] flex items-center justify-center shrink-0">
                3
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#111827]">You earn {commissionPercent}%</h3>
                <p className="text-[13px] text-[#6b7280] leading-relaxed mt-0.5">
                  Your {commissionPercent}% commission lands in your withdrawable balance after their first recharge.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
