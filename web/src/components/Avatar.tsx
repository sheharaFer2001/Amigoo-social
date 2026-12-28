'use client';

import React from 'react';
import { getMediaUrl } from '../lib/types';

interface AvatarProps {
  username: string;
  avatarKey?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-[88px] w-[88px] text-2xl',
};

export function Avatar({
  username,
  avatarKey,
  size = 'md',
  className = '',
}: AvatarProps) {
  const src = getMediaUrl(avatarKey);
  const initial = (username?.[0] || '?').toUpperCase();

  if (src) {
    return (
      <img
        src={src}
        alt={`@${username}`}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`@${username}`}
      className={`${SIZE_CLASSES[size]} rounded-full bg-gradient-to-br from-[#4F46E5] to-[#F97316] text-white font-bold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initial}
    </div>
  );
}

export function AmigoLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const boxClass =
    size === 'sm' ? 'h-8 w-8 rounded-[10px]' : 'h-9 w-9 rounded-[10px]';
  const textClass = size === 'sm' ? 'text-lg' : 'text-[22px]';

  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`flex ${boxClass} items-center justify-center bg-[#4F46E5] text-white shadow-sm`}
      >
        {/* Geometric circle-dot emblem */}
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
          <circle
            cx="12"
            cy="12"
            r="7"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          <circle cx="12" cy="12" r="2.6" fill="currentColor" />
        </svg>
      </span>
      <span
        className={`${textClass} font-extrabold tracking-[-0.03em] text-[#4F46E5] dark:text-[#6760FD]`}
      >
        Amigo
      </span>
    </div>
  );
}
