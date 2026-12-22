"use client";

import React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: "bg-[#FD3752] text-white hover:bg-[#E12642] border border-transparent shadow-xs",
    secondary: "bg-[#18181B] text-white hover:bg-[#27272A] border border-transparent",
    outline: "bg-white text-[#18181B] border border-[#E4E4E7] hover:bg-[#F4F4F5]",
    ghost: "bg-transparent text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]",
    danger: "bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent",
    success: "bg-[#16A34A] text-white hover:bg-[#15803D] border border-transparent",
  };

  const sizes = {
    sm: "h-8 px-3 text-xs font-medium rounded-md",
    md: "h-9 px-4 text-sm font-medium rounded-md",
    lg: "h-10 px-5 text-sm font-semibold rounded-md",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD3752] focus-visible:ring-offset-1",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("bg-white border border-[#E4E4E7] rounded-lg", className)}>
      {children}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-[#FFF1F2] text-[#FD3752] border-[#FECDD3]",
    APPROVED: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
    AUTO_APPROVED: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
    FLAGGED: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
    PAUSED: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
    SUSPENDED: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
    REJECTED: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
    COMPLETED: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
    FIXED: "bg-[#F4F4F5] text-[#18181B] border-[#E4E4E7]",
    MOVING: "bg-[#FFF1F2] text-[#E12642] border-[#FECDD3]",
  };

  const labelMap: Record<string, string> = {
    AUTO_APPROVED: "Auto-Approved",
    FLAGGED: "Needs Review",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    ACTIVE: "Active",
    PAUSED: "Paused",
    SUSPENDED: "Suspended",
    COMPLETED: "Completed",
    FIXED: "Fixed Sites",
    MOVING: "Moving / Transit",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full border whitespace-nowrap",
        map[status] ?? "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]"
      )}
    >
      {labelMap[status] ?? status}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        className={cn(
          "w-full bg-white border border-[#E4E4E7] rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]",
          maxWidth
        )}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-[#E4E4E7]">
          <div>
            <h2 className="text-base font-semibold text-[#18181B]">{title}</h2>
            {subtitle && <p className="text-xs text-[#52525B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
