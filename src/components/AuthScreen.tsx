import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Gift, Lock, User } from 'lucide-react';
import { api, setStoredToken } from '../api';
import type { UserProfile } from '../types';

interface AuthScreenProps {
  onAuthSuccess: (user: UserProfile) => void;
  onOpenTerms: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthSuccess, onOpenTerms }) => {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refFromUrl = (params.get('ref') || '').trim().toUpperCase();
    if (refFromUrl) {
      try {
        sessionStorage.setItem('green_ev_ref_code', refFromUrl);
      } catch {
        // ignore
      }
      setInviteCode(refFromUrl);
      setMode('register');
      return;
    }
    try {
      const savedRef = (sessionStorage.getItem('green_ev_ref_code') || '').trim().toUpperCase();
      if (savedRef) {
        setInviteCode(savedRef);
        setMode('register');
      }
    } catch {
      // ignore
    }
  }, []);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    setShowPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'register') {
        const res = await api.register({
          name,
          phone,
          password,
          confirmPassword,
          inviteCode: inviteCode || undefined,
        });
        setStoredToken(res.token);
        onAuthSuccess(res.user);
      } else {
        const res = await api.login({ phone, password });
        setStoredToken(res.token);
        onAuthSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white flex flex-col">
      {/* Top EV Station Hero Image */}
      <div className="relative w-full h-[205px] overflow-hidden bg-[#dff0e0] shrink-0">
        <img
          src="/images/auth-banner.jpg"
          alt="Green EV Charging Station"
          className="w-full h-full object-cover object-top"
          referrerPolicy="no-referrer"
        />
      </div>

      {/* Rounded White Form Container with Overlapping Circular Logo */}
      <div className="relative flex-1 bg-white rounded-t-[28px] -mt-6 px-6 pb-8 flex flex-col">
        {/* Overlapping Circular Green EV Logo Badge */}
        <div className="absolute -top-[52px] left-1/2 -translate-x-1/2 w-[104px] h-[104px] rounded-full bg-white shadow-[0_8px_28px_rgba(20,158,35,0.18)] flex items-center justify-center p-2.5 z-10">
          <img
            src="/images/green-ev-logo.png"
            alt="Green EV Logo"
            className="w-full h-full object-contain rounded-full"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Login / Register Tabs */}
        <div className="pt-[64px] grid grid-cols-2 border-b border-gray-200/90">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`relative pb-3.5 text-[17px] transition-colors whitespace-nowrap ${
              mode === 'login' ? 'font-bold text-[#111827]' : 'font-medium text-[#6b7280]'
            }`}
          >
            Login
            {mode === 'login' && (
              <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#149e23] rounded-full" />
            )}
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`relative pb-3.5 text-[17px] transition-colors whitespace-nowrap ${
              mode === 'register' ? 'font-bold text-[#111827]' : 'font-medium text-[#6b7280]'
            }`}
          >
            Register
            {mode === 'register' && (
              <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#149e23] rounded-full" />
            )}
          </button>
        </div>

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="pt-7 flex flex-col gap-4">
          {mode === 'register' && (
            <div className="flex items-center bg-[#f1f5f1] rounded-2xl h-[54px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#149e23]/35 transition">
              <User className="w-[19px] h-[19px] text-[#149e23] shrink-0" strokeWidth={2} />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                autoComplete="name"
                required
                className="w-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#9ca3af] outline-none"
              />
            </div>
          )}

          {/* +91 Mobile Number */}
          <div className="flex items-center bg-[#f1f5f1] rounded-2xl h-[54px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#149e23]/35 transition">
            <span className="text-[15px] font-bold text-[#111827] shrink-0 select-none">+91</span>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="Enter mobile number"
              autoComplete="tel-national"
              required
              className="w-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#9ca3af] outline-none tabular-nums"
            />
          </div>

          {/* Password */}
          <div className="flex items-center bg-[#f1f5f1] rounded-2xl h-[54px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#149e23]/35 transition">
            <Lock className="w-[19px] h-[19px] text-[#149e23] shrink-0" strokeWidth={2} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Enter login password' : 'Enter password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              className="w-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#9ca3af] outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="p-1.5 text-[#4b5563] hover:text-[#111827] transition-colors shrink-0"
            >
              {showPassword ? <EyeOff className="w-[19px] h-[19px]" /> : <Eye className="w-[19px] h-[19px]" />}
            </button>
          </div>

          {mode === 'register' && (
            <>
              {/* Confirm Password */}
              <div className="flex items-center bg-[#f1f5f1] rounded-2xl h-[54px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#149e23]/35 transition">
                <Lock className="w-[19px] h-[19px] text-[#149e23] shrink-0" strokeWidth={2} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm login password"
                  autoComplete="new-password"
                  required
                  className="w-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#9ca3af] outline-none"
                />
              </div>

              {/* Invitation Code */}
              <div className="flex items-center bg-[#f1f5f1] rounded-2xl h-[54px] px-4 gap-3 focus-within:ring-2 focus-within:ring-[#149e23]/35 transition">
                <Gift className="w-[19px] h-[19px] text-[#149e23] shrink-0" strokeWidth={2} />
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Invitation code (optional)"
                  className="w-full bg-transparent text-[15px] text-[#111827] placeholder:text-[#9ca3af] outline-none uppercase"
                />
              </div>
            </>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium px-4 py-2.5 rounded-xl text-center">
              {error}
            </div>
          )}

          {/* Terms Notice */}
          <p className="text-center text-[12.5px] text-[#6b7280] pt-1">
            {mode === 'register' ? 'By registering you agree to our ' : 'By logging in you agree to our '}
            <button
              type="button"
              onClick={onOpenTerms}
              className="text-[#149e23] font-semibold underline underline-offset-2 hover:text-[#0d851b]"
            >
              Terms &amp; Conditions
            </button>
          </p>

          {/* Primary Action Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full h-[52px] rounded-2xl green-ev-btn btn-animated text-white font-bold text-[15px] tracking-wider ${
              loading ? 'opacity-75 cursor-wait' : 'cursor-pointer'
            }`}
          >
            {loading ? 'Please wait...' : mode === 'register' ? 'REGISTER' : 'LOGIN'}
          </button>

          {/* Bottom Account Switch Link */}
          <div className="pt-2 text-center text-[14px]">
            {mode === 'register' ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-[#149e23] font-bold hover:underline"
              >
                I already have an account
              </button>
            ) : (
              <span className="text-[#6b7280]">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-[#149e23] font-bold hover:underline"
                >
                  Register
                </button>
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
