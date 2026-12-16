"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Megaphone,
  ShieldAlert,
  Building2,
  Users,
  MapPin,
  ScrollText,
  Menu,
  X,
  LogOut,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/primitives";

interface AdminShellProps {
  children: React.ReactNode;
  flaggedCount?: number;
}

const navItems = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/brands", label: "Brands & Plans", icon: Building2 },
  { href: "/admin/assets", label: "Asset Types", icon: MapPin },
  { href: "/admin/campaigns", label: "OOH Campaigns", icon: Megaphone },
  { href: "/admin/queue", label: "Live Proof Feed", icon: ShieldAlert, showBadge: true },
  { href: "/admin/audit", label: "Audit Log", icon: ScrollText },
];

export function AdminShell({ children, flaggedCount = 0 }: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#E4E4E7]">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-[#E4E4E7] flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2.5 cursor-pointer">
          <img
            src="/images/nbh-logo.png"
            alt="NoBrokerHood"
            className="h-9 w-auto object-contain"
          />
        </Link>
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFF1F2] text-[#FD3752] border border-[#FECDD3]">
          Super Admin
        </span>
      </div>

      {/* Navigation */}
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
                "flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer",
                active
                  ? "bg-[#FFF1F2] text-[#FD3752]"
                  : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    active ? "text-[#FD3752]" : "text-[#71717A]"
                  )}
                />
                {item.label}
              </span>
              {item.showBadge && flaggedCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-[#FD3752] text-white">
                  {flaggedCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer / User */}
      <div className="p-3 border-t border-[#E4E4E7]">
        <div className="flex items-center justify-between px-2 py-2 rounded-md bg-[#FAFAFA] border border-[#E4E4E7]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#18181B] truncate">NBH Monetization Ops</p>
            <p className="text-[11px] text-[#52525B] truncate">superadmin@nobrokerhood.com</p>
          </div>
          <Link
            href="/"
            title="Sign out"
            className="p-1.5 rounded text-[#71717A] hover:text-[#FD3752] hover:bg-[#FFF1F2] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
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
              NoBrokerHood OOH Campaign Execution & Verification Control
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/admin/queue">
              <Button variant="outline" size="sm">
                <ShieldAlert className="w-3.5 h-3.5 text-[#FD3752]" />
                <span>Live Proof ({flaggedCount})</span>
              </Button>
            </Link>
            <Link href="/admin/brands?new=1">
              <Button variant="primary" size="sm">
                <Plus className="w-3.5 h-3.5" />
                <span>Onboard Brand</span>
              </Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
