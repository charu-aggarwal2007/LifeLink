import React from 'react';
import { cn } from '../../lib/utils.js';

export function Logo({ size = 'md', showTagline = false, light = false, className }) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-xl' : 'text-[17px]';

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          iconSize,
          'rounded-[9px] flex items-center justify-center shrink-0 shadow-sm',
          light ? 'bg-white' : 'bg-crimson-600'
        )}
      >
        <svg viewBox="0 0 32 32" className="w-[72%] h-[72%]" fill="none" aria-hidden="true">
          <path
            d="M16 4.5C16 4.5 7.5 14 7.5 19.6C7.5 24.3 11.3 28 16 28C20.7 28 24.5 24.3 24.5 19.6C24.5 14 16 4.5 16 4.5Z"
            fill={light ? '#C62838' : '#FFFFFF'}
          />
          <path
            d="M10.8 19.5H13.5L14.9 16.5L16.9 22.4L18.4 19.5H21.2"
            stroke={light ? '#FFFFFF' : '#C62838'}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="leading-tight">
        <div
          className={cn(
            textSize,
            'font-extrabold tracking-[-0.03em]',
            light ? 'text-white' : 'text-ink'
          )}
        >
          LIFE<span className={light ? 'text-crimson-200' : 'text-crimson-600'}>LINK</span>
        </div>
        {showTagline && (
          <div className={cn('text-[11px] font-medium tracking-wide', light ? 'text-white/75' : 'text-ink-muted')}>
            Donate Blood, Save Lives
          </div>
        )}
      </div>
    </div>
  );
}
