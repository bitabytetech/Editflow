'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Film, UserCheck } from 'lucide-react';
import { AuthForm } from '@/components/auth/AuthForm';
import { getGuestId } from '@/lib/api';

export default function AuthPage() {
  const router = useRouter();

  const handleGuestMode = () => {
    getGuestId();
    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="flex items-center gap-2.5 mb-8">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
          <Film className="w-5 h-5 text-white" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="font-bold text-xl tracking-tight text-white">BitaByte Studio</span>
          <span className="text-[10px] text-zinc-400">by BitaByte Technologies</span>
        </div>
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-7 shadow-2xl">
        <AuthForm onSuccess={() => router.push('/dashboard')} />

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-zinc-800" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase">
            <span className="bg-zinc-900 px-2.5 text-zinc-500">or</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGuestMode}
          className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-sm font-medium text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <UserCheck className="w-4 h-4 text-emerald-400" />
          Continue as Guest (Edit Without Login)
        </button>
        <p className="text-[11px] text-zinc-500 text-center mt-2.5">
          Guests can create and edit projects freely. Sign in is only required when exporting.
        </p>
      </div>
    </div>
  );
}
