import React from 'react';
import { Send, X } from 'lucide-react';

interface WelcomeModalProps {
  open: boolean;
  onClose: () => void;
  onOpenChannel: () => void;
}

const INFO_ROWS = [
  { label: 'Launch Date', value: '3 Nov 2026' },
  { label: 'Minimum Recharge', value: '₹290' },
  { label: 'Minimum Withdrawal', value: '₹200' },
  { label: 'Withdrawal Time', value: '7:00 AM - 6:00 PM' },
  { label: 'Daily Income', value: 'Midnight · 00:00 IST' },
  { label: 'Team Commission', value: '70%' },
];

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onClose, onOpenChannel }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[3px] flex items-center justify-center p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[368px] bg-white rounded-[26px] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Green Gradient Header */}
        <div className="green-ev-modal-header px-4 py-3.5 flex items-center justify-between">
          <div className="w-8" aria-hidden="true" />
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white p-1 flex items-center justify-center shadow-sm shrink-0">
              <img
                src="/images/green-ev-logo.png"
                alt="Green EV"
                className="w-full h-full object-contain rounded-full"
                referrerPolicy="no-referrer"
              />
            </div>
            <h2 className="text-white font-bold text-[16.5px] tracking-tight whitespace-nowrap">
              Welcome to Green EV
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close welcome dialog"
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Info Rows + Official Channel CTA */}
        <div className="p-4 space-y-2.5">
          {INFO_ROWS.map((row) => (
            <div
              key={row.label}
              className="bg-[#f1f8f1] rounded-xl px-4 py-3 flex items-center justify-between gap-3"
            >
              <span className="text-[#374151] text-[13.5px] font-medium">{row.label}</span>
              <span className="text-[#149e23] text-[13.5px] font-bold tabular-nums text-right">
                {row.value}
              </span>
            </div>
          ))}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChannel();
              }}
              className="w-full h-[48px] rounded-2xl green-ev-btn text-white font-bold text-[15px] flex items-center justify-center gap-2 transition-transform"
            >
              <Send className="w-[17px] h-[17px]" strokeWidth={2.2} />
              <span>Official Channel</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
