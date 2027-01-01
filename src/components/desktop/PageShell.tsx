// src/components/desktop/PageShell.tsx
// Shared Wispr-Flow-inspired layout primitives styled in Dub light design tokens.
import React, { useState } from "react";
import { X } from "lucide-react";

export function PageContainer({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`max-w-[820px] mx-auto px-5 sm:px-8 py-8 space-y-5 ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="font-display-heading text-[28px] leading-[1.15] text-foreground truncate">
            {title}
          </h1>
          {badge && (
            <span className="px-2 py-0.5 text-[11px] font-mono font-medium rounded-full border border-border bg-muted/60 text-muted-foreground shrink-0 tabular-nums">
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-[13px] text-muted-foreground mt-1">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function UnderlineTabs<T extends string>({
  tabs,
  active,
  onChange,
  rightSlot,
}: {
  tabs: { id: T; label: string; count?: number }[];
  active: T;
  onChange: (id: T) => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border">
      <div className="flex items-center gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`pb-2.5 text-[13px] font-medium border-b-2 -mb-px whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center gap-1.5 pb-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}

export function BannerCard({
  storageKey,
  eyebrow,
  title,
  description,
  actions,
}: {
  storageKey?: string;
  eyebrow?: React.ReactNode;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  const [dismissed, setDismissed] = useState(() =>
    storageKey ? localStorage.getItem(storageKey) === "true" : false
  );

  if (dismissed) return null;

  return (
    <div className="relative rounded-[12px] border border-border bg-[#f5f5f5] dark:bg-muted p-5 sm:p-6 dub-dot-grid overflow-hidden">
      {storageKey && (
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            localStorage.setItem(storageKey, "true");
          }}
          className="absolute top-3.5 right-3.5 p-1 rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-card transition-colors cursor-pointer"
          aria-label="Dismiss banner"
        >
          <X size={14} />
        </button>
      )}
      <div className="space-y-2 max-w-2xl pr-6">
        {eyebrow}
        <h2 className="font-display-heading text-[22px] sm:text-[24px] leading-[1.2] text-foreground">
          {title}
        </h2>
        <p className="text-[13px] leading-[1.5] text-muted-foreground">{description}</p>
        {actions && <div className="pt-2 flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function RowList({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[12px] border border-border bg-card divide-y divide-border overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

export function CleanEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
      <div className="w-10 h-10 rounded-full border border-border bg-muted/40 flex items-center justify-center mb-3 text-muted-foreground">
        {icon}
      </div>
      <p className="text-[14px] font-medium text-foreground mb-1">{title}</p>
      <p className="text-[12px] text-muted-foreground max-w-sm leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
