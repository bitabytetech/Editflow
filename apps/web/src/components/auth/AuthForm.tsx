'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Lock, Mail, RefreshCw, User } from 'lucide-react';
import type { UserProfile } from '@editflow/shared-types';
import { api, ApiHttpError, ApiOfflineError } from '@/lib/api';

interface AuthFormProps {
  initialMode?: 'login' | 'register';
  title?: string;
  subtitle?: string;
  compact?: boolean;
  onSuccess?: (user: UserProfile) => void;
}

export const AuthForm: React.FC<AuthFormProps> = ({
  initialMode = 'login',
  title,
  subtitle,
  compact = false,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'verify'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.auth.register({ name, email, password });
        setEmail(res.email);
        setOtpCode('');
        setMode('verify');
        setResendCooldown(30);
        setInfoMessage(res.message);
        return;
      }

      if (mode === 'verify') {
        const auth = await api.auth.verifyEmail({ email, code: otpCode.trim() });
        onSuccess?.(auth.user);
        return;
      }

      const auth = await api.auth.login({ email, password });
      onSuccess?.(auth.user);
    } catch (err) {
      if (err instanceof ApiHttpError && err.requiresVerification) {
        setEmail(err.email ?? email);
        setOtpCode('');
        setMode('verify');
        setResendCooldown(30);
        setInfoMessage(err.message);
      } else if (err instanceof ApiOfflineError) {
        setError('Authentication service is currently unreachable. Please try again.');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || resending || !email.trim()) return;
    setError(null);
    setInfoMessage(null);
    setResending(true);
    try {
      const res = await api.auth.resendVerification({ email });
      setInfoMessage(res.message);
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend verification code');
    } finally {
      setResending(false);
    }
  };

  const heading =
    mode === 'verify'
      ? 'Verify your email'
      : title ?? (mode === 'login' ? 'Welcome back' : 'Create your BitaByte Studio account');

  const description =
    mode === 'verify'
      ? `Enter the 6-digit verification code sent to ${email}.`
      : subtitle ??
        (mode === 'login'
          ? 'Sign in with your verified email to export videos. Your media stays in your browser.'
          : 'Create a free account and verify your email to unlock MP4 & WebM exports.');

  return (
    <div>
      {mode !== 'verify' && (
        <div
          className={`flex rounded-xl bg-[#050C1B] p-1 border border-[#162B52] ${
            compact ? 'mb-4' : 'mb-6'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfoMessage(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#002050] text-white border border-[#00A0F0]/50 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setInfoMessage(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#002050] text-white border border-[#00A0F0]/50 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>
      )}

      <h2 className={`${compact ? 'text-base' : 'text-xl'} font-bold text-white`}>{heading}</h2>
      <p className="text-xs text-zinc-400 mt-1">{description}</p>

      {infoMessage && (
        <div className="mt-4 p-3 rounded-xl bg-[#00A0F0]/10 border border-[#00A0F0]/35 text-xs text-[#7DD3FC]">
          {infoMessage}
        </div>
      )}

      {error && (
        <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={`${compact ? 'mt-4 space-y-3' : 'mt-5 space-y-4'}`}>
        {mode === 'verify' ? (
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              6-Digit Verification Code
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#00A0F0] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050C1B] border border-[#162B52] text-center font-mono text-lg tracking-[0.35em] text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00A0F0]"
              />
            </div>
          </div>
        ) : (
          <>
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00A0F0]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00A0F0]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050C1B] border border-[#162B52] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00A0F0]"
                />
              </div>
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={loading || (mode === 'verify' && otpCode.length !== 6)}
          className="w-full py-2.5 rounded-xl bg-[#F07000] hover:bg-[#ff7f14] disabled:opacity-50 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#F07000]/20 cursor-pointer"
        >
          {loading
            ? 'Please wait...'
            : mode === 'verify'
            ? 'Verify & Continue'
            : mode === 'login'
            ? 'Sign In'
            : 'Send Verification Code'}
          <ArrowRight className="w-4 h-4" />
        </button>

        {mode === 'verify' && (
          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              onClick={handleResendCode}
              disabled={resendCooldown > 0 || resending}
              className="inline-flex items-center gap-1.5 text-[#00A0F0] hover:text-[#38BDF8] disabled:text-zinc-500 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMessage(null);
              }}
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
