"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Megaphone,
  Coins,
  ShieldAlert,
  ShieldX,
  Search,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  LayoutGrid,
  List,
} from "lucide-react";
import { Card, StatusBadge, Button } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface CampaignRow {
  id: string;
  name: string;
  brandId: string;
  brandName: string;
  assetType: string;
  trackingMode: string;
  totalTarget: number;
  approvedCount: number;
  flaggedCount: number;
  rejectedCount: number;
  agencies: { id: string; name: string; units: number }[];
  endDate: string;
  status: string;
}

interface RecentFlagged {
  id: string;
  campaignName: string;
  brandName: string;
  agencyName: string;
  executorName: string;
  siteName: string;
  aiScore: number;
  flags: string[];
  imageUrl: string;
  capturedAt: string;
}

interface OverviewClientProps {
  kpis: {
    activeCampaigns: number;
    totalCampaigns: number;
    totalCredits: number;
    usedCredits: number;
    flaggedCount: number;
    rejectedCount: number;
    approvedCount: number;
  };
  campaigns: CampaignRow[];
  brands: { id: string; name: string }[];
  agencies: { id: string; name: string }[];
  recentFlagged: RecentFlagged[];
}

export function OverviewClient({
  kpis,
  campaigns,
  brands,
  agencies,
  recentFlagged,
}: OverviewClientProps) {
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.brandName.toLowerCase().includes(search.toLowerCase()) ||
        c.assetType.toLowerCase().includes(search.toLowerCase());
      const matchesBrand = brandFilter === "ALL" || c.brandId === brandFilter;
      const matchesAgency =
        agencyFilter === "ALL" || c.agencies.some((a) => a.id === agencyFilter);
      const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
      return matchesSearch && matchesBrand && matchesAgency && matchesStatus;
    });
  }, [campaigns, search, brandFilter, agencyFilter, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">Super Admin Overview</h1>
          <p className="text-sm text-[#52525B] mt-0.5">
            Real-time visibility across all OOH Brands, Asset Credits, and Proof Verification.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/assets">
            <Button variant="outline" size="sm">OOH Asset Types</Button>
          </Link>
          <Link href="/admin/brands?new=1">
            <Button variant="primary" size="sm">Onboard Brand</Button>
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Active Campaigns</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-[#18181B]">
              {kpis.activeCampaigns}
            </span>
            <span className="text-xs text-[#52525B]">of {kpis.totalCampaigns} total</span>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Brand Credits Used</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-[#18181B]">
              {kpis.usedCredits.toLocaleString()}
            </span>
            <span className="text-xs text-[#52525B] font-mono-tabular">
              / {kpis.totalCredits.toLocaleString()}
            </span>
          </div>
        </Card>

        <Link href="/admin/queue" className="block cursor-pointer">
          <Card className="p-4 hover:border-[#FD3752] transition-colors h-full">
            <p className="text-xs font-medium text-[#52525B]">Live Proof Feed</p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold font-mono-tabular text-[#B45309]">
                {kpis.flaggedCount}
              </span>
              <span className="text-xs font-semibold text-[#FD3752] flex items-center gap-0.5">
                View Feed <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Card>
        </Link>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Fraud Blocked</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-[#B91C1C]">
              {kpis.rejectedCount}
            </span>
            <span className="text-xs text-[#15803D] font-semibold">
              {kpis.approvedCount} verified
            </span>
          </div>
        </Card>
      </div>

      {/* Exception / Alert Strip */}
      {kpis.flaggedCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
            <p className="text-xs sm:text-sm text-[#92400E]">
              <span className="font-semibold">{kpis.flaggedCount} submissions</span> are flagged for Ops review (indoor GPS drift, duplicate plate/pHash, or partial obstruction).
            </p>
          </div>
          <Link href="/admin/queue" className="shrink-0">
            <Button variant="primary" size="sm">Review Now</Button>
          </Link>
        </div>
      )}

      {/* Main Grid: Campaigns Table + Quick Queue Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 overflow-hidden">
          <div className="p-4 border-b border-[#E4E4E7] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#18181B]">
                All Physical Campaigns ({filteredCampaigns.length})
              </h2>
              <Link href="/admin/campaigns" className="text-xs font-medium text-[#FD3752] hover:underline">
                View All →
              </Link>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="relative sm:col-span-1">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search campaign..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
                />
              </div>

              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752] cursor-pointer"
              >
                <option value="ALL">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>

              <select
                value={agencyFilter}
                onChange={(e) => setAgencyFilter(e.target.value)}
                className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752] cursor-pointer"
              >
                <option value="ALL">All Agencies</option>
                {agencies.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752] cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                  <th className="py-2.5 px-4">Campaign / Brand</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Agencies</th>
                  <th className="py-2.5 px-3">Verified / Target</th>
                  <th className="py-2.5 px-3">End Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-xs">
                {filteredCampaigns.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#52525B]">
                      No campaigns match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredCampaigns.map((c) => {
                    const pct = Math.min(
                      100,
                      Math.round((c.approvedCount / Math.max(1, c.totalTarget)) * 100)
                    );
                    return (
                      <tr key={c.id} className="hover:bg-[#FAFAFA] transition-colors">
                        <td className="py-3 px-4">
                          <Link
                            href={`/admin/campaigns/${c.id}`}
                            className="font-semibold text-[#18181B] hover:text-[#FD3752] block"
                          >
                            {c.name}
                          </Link>
                          <span className="text-[11px] text-[#52525B]">
                            {c.brandName} · {c.assetType}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={c.trackingMode} />
                        </td>
                        <td className="py-3 px-3 text-[#52525B]">
                          {c.agencies.length === 0
                            ? "Unassigned"
                            : c.agencies.map((a) => a.name).join(", ")}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-medium text-[#18181B]">
                              {c.approvedCount}/{c.totalTarget}
                            </span>
                            {c.flaggedCount > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] font-medium">
                                {c.flaggedCount} flagged
                              </span>
                            )}
                          </div>
                          <div className="w-24 h-1.5 bg-[#F4F4F5] rounded-full mt-1 overflow-hidden">
                            <div
                              className="h-full bg-[#FD3752] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                          {formatDate(c.endDate)}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Link
                            href={`/admin/campaigns/${c.id}`}
                            className="inline-flex items-center gap-1 font-medium text-[#FD3752] hover:underline"
                          >
                            Open <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Quick Ops Review Preview */}
        <Card className="overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#E4E4E7] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181B]">Flagged Queue Preview</h2>
            <Link href="/admin/queue" className="text-xs font-medium text-[#FD3752] hover:underline">
              Open Full Queue →
            </Link>
          </div>
          <div className="divide-y divide-[#E4E4E7] flex-1">
            {recentFlagged.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center gap-2">
                <CheckCircle2 className="w-7 h-7 text-[#16A34A]" />
                <p className="text-sm font-medium text-[#18181B]">All caught up!</p>
                <p className="text-xs text-[#52525B]">No flagged submissions waiting.</p>
              </div>
            ) : (
              recentFlagged.map((item) => (
                <Link
                  key={item.id}
                  href={`/admin/queue?focus=${item.id}`}
                  className="p-3.5 flex items-start gap-3 hover:bg-[#FAFAFA] transition-colors cursor-pointer"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.siteName}
                    className="w-12 h-12 rounded-md object-cover border border-[#E4E4E7] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#18181B] truncate">
                        {item.siteName}
                      </p>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#B45309]">
                        AI {item.aiScore}%
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52525B] truncate">
                      {item.brandName} · {item.executorName} ({item.agencyName})
                    </p>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {item.flags.slice(0, 2).map((flag, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]"
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
