"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, QrCode, Users, Link2, ShieldAlert, LogOut, Menu, X } from "lucide-react";
import { ReadOnlyProvider } from "@/components/ui/ReadOnlyContext";
import { cn } from "@/lib/utils";

interface BrandShellProps {
  brandName: string;
  contactEmail: string;
  remainingCredits: number;
  canAssignAgencies: boolean;
  canCreateFieldLinks: boolean;
  accessLevel?: string;
  children: React.ReactNode;
}

export function BrandShell({
  brandName,
  contactEmail,
  remainingCredits,
  canAssignAgencies,
  canCreateFieldLinks,
  accessLevel = "EDIT",
  children,
}: BrandShellProps) {
  const isViewOnly = accessLevel === "VIEW_ONLY";
  const navItems = [
    { href: "/brand", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/brand/queue", label: "Live Proof Feed", icon: ShieldAlert },
    ...(!isViewOnly
      ? [{ href: "/brand/creatives", label: "Creative Generator", icon: QrCode }]
      : []),
    ...(!isViewOnly && canAssignAgencies
      ? [{ href: "/brand/agencies", label: "Agencies & Forward", icon: Users }]
      : []),
    ...(!isViewOnly && canCreateFieldLinks
      ? [{ href: "/brand/links", label: "Field Links", icon: Link2 }]
      : []),
  ];
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    await fetch("/api/brand/auth", { method: "DELETE" });
    router.push("/brand-login");
    router.refresh();
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#E4E4E7]">
      <div className="px-5 py-4 border-b border-[#E4E4E7] flex items-center justify-between">
        <Link href="/brand" className="flex items-center gap-2 cursor-pointer">
          <img
            src="/images/nbh-logo.png"
            alt="NoBrokerHood"
            className="h-9 w-auto object-contain"
          />
        </Link>
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFF1F2] text-[#FD3752] border border-[#FECDD3]">
          Brand
        </span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer",
                active
                  ? "bg-[#FFF1F2] text-[#FD3752]"
                  : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              )}
            >
              <Icon
                className={cn(
                  "w-4 h-4 shrink-0",
                  active ? "text-[#FD3752]" : "text-[#71717A]"
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E4E4E7]">
        <div className="flex items-center justify-between px-2.5 py-2 rounded-md bg-white border border-[#E4E4E7]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#18181B] truncate">{brandName}</p>
            <p className="text-[11px] text-[#52525B] truncate">{contactEmail}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded text-[#71717A] hover:text-[#FD3752] hover:bg-[#FFF1F2] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-white">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E4E4E7] px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-md border border-[#E4E4E7] text-[#18181B] cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <span className="text-xs font-medium text-[#52525B] hidden sm:inline">
              {brandName} · OOH Campaign & Creative Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            {accessLevel === "VIEW_ONLY" && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                View Only
              </span>
            )}
            <span className="text-xs font-mono-tabular px-2.5 py-1 rounded-md border border-[#E4E4E7] bg-white text-[#18181B]">
              <strong className="text-[#FD3752]">{remainingCredits.toLocaleString()}</strong> credits available
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {accessLevel === "VIEW_ONLY" && (
            <div className="mb-4 px-4 py-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
              <strong>Read-Only Access:</strong> Super Admin has set your account to <strong>View Only</strong>. You can view campaigns, credits, and proof reports, while creating or editing is disabled.
            </div>
          )}
          <ReadOnlyProvider isReadOnly={accessLevel === "VIEW_ONLY"}>
            {children}
          </ReadOnlyProvider>
        </main>
      </div>
    </div>
  );
}
