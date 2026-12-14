'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserCheck } from 'lucide-react';
import { AuthForm } from '@/components/auth/AuthForm';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { getGuestId } from '@/lib/api';

export default function AuthPage() {
  const router = useRouter();

  const handleGuestMode = () => {
    getGuestId();
    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#050C1B] flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <BrandLogo size="lg" />
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-[#162B52] bg-[#0A162E]/90 p-7 shadow-2xl">
        <AuthForm onSuccess={() => router.push('/dashboard')} />

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#162B52]" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase">
            <span className="bg-[#0A162E] px-2.5 text-zinc-500">or</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGuestMode}
          className="w-full py-2.5 rounded-xl bg-[#002050]/70 hover:bg-[#002050] border border-[#1E3A6E] text-sm font-medium text-zinc-100 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <UserCheck className="w-4 h-4 text-[#00A0F0]" />
          Continue as Guest (Edit Without Login)
        </button>
        <p className="text-[11px] text-zinc-400 text-center mt-2.5">
          Guests can create and edit projects freely. Verified email login is only required for export.
        </p>
      </div>
    </div>
  );
}
