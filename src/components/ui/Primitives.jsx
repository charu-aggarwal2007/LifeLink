import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils.js';

export function Card({ children, className, hover = false, ...props }) {
  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-surface-border shadow-card',
        hover && 'transition-all duration-200 hover:shadow-card-hover hover:border-slate-300/80',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  icon: Icon,
  loading = false,
  disabled = false,
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-crimson-600 text-white hover:bg-crimson-700 active:bg-crimson-800 shadow-sm border border-crimson-600',
    secondary:
      'bg-white text-ink hover:bg-surface-muted active:bg-slate-200/70 border border-surface-border shadow-sm',
    soft:
      'bg-crimson-100 text-crimson-700 hover:bg-crimson-200/70 border border-transparent',
    ghost:
      'bg-transparent text-ink-secondary hover:bg-surface-muted hover:text-ink border border-transparent',
    danger:
      'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200',
    success:
      'bg-sage-600 text-white hover:bg-sage-700 border border-sage-600 shadow-sm',
  };

  const sizes = {
    xs: 'h-7 px-2.5 text-xs rounded-lg gap-1.5',
    sm: 'h-9 px-3.5 text-[13px] rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-12 px-6 text-[15px] rounded-xl gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson-600/30 disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : Icon ? (
        <Icon className={size === 'xs' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      ) : null}
      {children}
    </button>
  );
}

export function Badge({ children, className, dot, dotClass }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap',
        className
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full', dotClass)} />}
      {children}
    </span>
  );
}

export function BloodGroupPill({ group, size = 'md', active = false }) {
  const sizes = {
    sm: 'w-9 h-9 text-xs rounded-lg',
    md: 'w-11 h-11 text-sm rounded-xl',
    lg: 'w-14 h-14 text-lg rounded-2xl',
  };
  return (
    <div
      className={cn(
        'flex items-center justify-center font-extrabold tracking-tight shrink-0 transition-colors',
        sizes[size],
        active
          ? 'bg-crimson-600 text-white shadow-sm'
          : 'bg-crimson-100 text-crimson-700 border border-crimson-200/70'
      )}
    >
      {group}
    </div>
  );
}

export function Input({ label, error, icon: Icon, className, ...props }) {
  return (
    <label className="block space-y-1.5 w-full">
      {label && <span className="block text-[13px] font-semibold text-ink">{label}</span>}
      <div className="relative">
        {Icon && (
          <Icon className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        <input
          className={cn(
            'w-full h-10 bg-white border border-surface-border rounded-xl text-sm text-ink placeholder:text-ink-subtle transition-all',
            'focus:outline-none focus:border-crimson-600 focus:shadow-focus',
            Icon ? 'pl-10 pr-3.5' : 'px-3.5',
            error && 'border-red-400 focus:border-red-500',
            className
          )}
          {...props}
        />
      </div>
      {error && <span className="text-xs text-red-600 font-medium">{error}</span>}
    </label>
  );
}

export function Select({ label, error, children, className, ...props }) {
  return (
    <label className="block space-y-1.5 w-full">
      {label && <span className="block text-[13px] font-semibold text-ink">{label}</span>}
      <select
        className={cn(
          'w-full h-10 bg-white border border-surface-border rounded-xl px-3.5 text-sm text-ink transition-all',
          'focus:outline-none focus:border-crimson-600 focus:shadow-focus',
          error && 'border-red-400',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && <span className="text-xs text-red-600 font-medium">{error}</span>}
    </label>
  );
}

export function Textarea({ label, error, className, ...props }) {
  return (
    <label className="block space-y-1.5 w-full">
      {label && <span className="block text-[13px] font-semibold text-ink">{label}</span>}
      <textarea
        className={cn(
          'w-full min-h-[96px] bg-white border border-surface-border rounded-xl px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-all resize-y',
          'focus:outline-none focus:border-crimson-600 focus:shadow-focus',
          error && 'border-red-400',
          className
        )}
        {...props}
      />
      {error && <span className="text-xs text-red-600 font-medium">{error}</span>}
    </label>
  );
}

export function Modal({ open, onClose, title, subtitle, size = 'md', children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  }[size];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative w-full bg-white rounded-2xl border border-surface-border shadow-modal max-h-[90vh] flex flex-col overflow-hidden',
              maxW
            )}
          >
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-surface-border shrink-0">
                <div>
                  {title && <h3 className="text-lg font-bold text-ink tracking-tight">{title}</h3>}
                  {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="overflow-y-auto px-6 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse bg-slate-200/70 rounded-xl', className)} />;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-crimson-50 text-crimson-600 flex items-center justify-center mb-4">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h4 className="text-[15px] font-bold text-ink">{title}</h4>
      <p className="text-sm text-ink-muted mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function AnimatedNumber({ value, suffix = '' }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 650;
    const startedAt = performance.now();
    let frame;

    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (target - start) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return (
    <span className="tabular-nums">
      {display.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}
