'use client';

import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showBadge?: boolean;
  badgeText?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showBadge = false,
  badgeText = 'Video Studio',
}) => {
  const heightClass =
    size === 'sm' ? 'h-6' : size === 'lg' ? 'h-10' : 'h-7';
  const paddingClass =
    size === 'sm' ? 'px-2 py-0.5 rounded-lg' : size === 'lg' ? 'px-3.5 py-2 rounded-2xl' : 'px-2.5 py-1 rounded-xl';

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <span
        className={`inline-flex items-center justify-center bg-white border border-[#002050]/15 shadow-sm ${paddingClass}`}
      >
        <img
          src="/brand/bitabyte-logo.png"
          alt="BitaByte Technologies"
          className={`${heightClass} w-auto object-contain select-none`}
        />
      </span>
      {showBadge && (
        <span className="hidden sm:inline-flex items-center text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#00A0F0]/15 text-[#38BDF8] border border-[#00A0F0]/35">
          {badgeText}
        </span>
      )}
    </span>
  );
};
