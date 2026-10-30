import { cn } from "@/lib/utils";
import React from "react";

export type BadgeVariant =
  | 'default'
  | 'critical'
  | 'high'
  | 'medium'
  | 'low'
  | 'info'
  | 'success'
  | 'failed'
  | 'running'
  | 'prod'
  | 'staging'
  | 'dev'
  | 'kev'
  | 'warning'
  | 'outline'
  | 'mint'
  | 'cyan';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'xs' | 'sm' | 'md';
  dot?: boolean;
}

export function Badge({ 
  className, 
  variant = 'default', 
  size = 'sm',
  dot = false,
  children, 
  ...props 
}: BadgeProps) {
  const sizeClasses = {
    xs: "px-1.5 py-0.5 text-[10px] gap-1",
    sm: "px-2 py-0.5 text-xs gap-1.5",
    md: "px-2.5 py-1 text-xs gap-1.5",
  };

  const variants: Record<BadgeVariant, { base: string; dotColor: string }> = {
    default: {
      base: "bg-slate-100 text-slate-700 border border-slate-200/80 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700/60",
      dotColor: "bg-slate-400 dark:bg-slate-500"
    },
    critical: {
      base: "bg-red-50 text-red-700 border border-red-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 font-semibold",
      dotColor: "bg-rose-500 animate-pulse"
    },
    high: {
      base: "bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20 font-semibold",
      dotColor: "bg-orange-500"
    },
    medium: {
      base: "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 font-medium",
      dotColor: "bg-amber-500"
    },
    low: {
      base: "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20 font-medium",
      dotColor: "bg-blue-500"
    },
    info: {
      base: "bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-800/40 dark:text-slate-400 dark:border-slate-700/50",
      dotColor: "bg-slate-400"
    },
    success: {
      base: "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 font-medium",
      dotColor: "bg-emerald-500"
    },
    failed: {
      base: "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30 font-semibold",
      dotColor: "bg-rose-500"
    },
    running: {
      base: "bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/20 font-medium",
      dotColor: "bg-sky-500 animate-pulse"
    },
    prod: {
      base: "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:border-purple-500/25 font-semibold",
      dotColor: "bg-purple-500"
    },
    staging: {
      base: "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25 font-semibold",
      dotColor: "bg-amber-500"
    },
    dev: {
      base: "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25 font-semibold",
      dotColor: "bg-emerald-500"
    },
    kev: {
      base: "bg-rose-600 text-white border border-rose-500 shadow-xs font-mono font-bold tracking-wider",
      dotColor: "bg-white animate-ping"
    },
    warning: {
      base: "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 font-semibold",
      dotColor: "bg-amber-500"
    },
    outline: {
      base: "bg-transparent text-slate-700 border border-slate-300 dark:text-slate-300 dark:border-slate-700 font-medium",
      dotColor: "bg-slate-400"
    },
    mint: {
      base: "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 font-semibold",
      dotColor: "bg-emerald-500"
    },
    cyan: {
      base: "bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-400 dark:border-cyan-500/20 font-semibold",
      dotColor: "bg-cyan-500"
    }
  };

  const selected = variants[variant] || variants.default;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-medium tracking-tight transition-colors whitespace-nowrap",
        selected.base,
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", selected.dotColor)} />
      )}
      {children}
    </span>
  );
}
