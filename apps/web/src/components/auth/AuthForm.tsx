'use client';

import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, User } from 'lucide-react';
import type { UserProfile } from '@editflow/shared-types';
import { api, ApiOfflineError } from '@/lib/api';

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
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth =
        mode === 'register'
          ? await api.auth.register({ name, email, password })
          : await api.auth.login({ email, password });
      onSuccess?.(auth.user);
    } catch (err) {
      if (err instanceof ApiOfflineError) {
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

  const heading =
    title ?? (mode === 'login' ? 'Welcome back' : 'Create your BitaByte Studio account');
  const description =
    subtitle ??
    (mode === 'login'
      ? 'Sign in to export your rendered videos. Your media stays private in your browser.'
      : 'Create a free account to unlock MP4 & WebM video exports.');

  return (
    <div>
      <div className={`flex rounded-xl bg-zinc-950 p-1 border border-zinc-800 ${compact ? 'mb-4' : 'mb-6'}`}>
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mode === 'login' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError(null);
          }}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            mode === 'register' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Create Account
        </button>
      </div>

      <h2 className={`${compact ? 'text-base' : 'text-xl'} font-bold text-white`}>{heading}</h2>
      <p className="text-xs text-zinc-400 mt-1">{description}</p>

      {error && (
        <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={`${compact ? 'mt-4 space-y-3' : 'mt-5 space-y-4'}`}>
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
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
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
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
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
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {loading
            ? 'Please wait...'
            : mode === 'login'
            ? 'Sign In'
            : 'Create Account'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
