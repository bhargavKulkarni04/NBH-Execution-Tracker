"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Search, QrCode, Users } from "lucide-react";
import { Card, StatusBadge, Button } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";
import { formatDate } from "@/lib/utils";

interface CampaignRow {
  id: string;
  name: string;
  assetType: string;
  totalTarget: number;
  codesIssued: number;
  agencies: { id: string; name: string; units: number }[];
  startDate: string;
  endDate: string;
  status: string;
}

export function BrandOverviewClient({
  brandName,
  planName,
  totalCredits,
  totalCodesIssued,
  totalVerified,
  canAssignAgencies,
  campaigns,
}: {
  brandName: string;
  planName: string;
  totalCredits: number;
  remainingCredits?: number;
  assetTypes?: string[];
  totalCodesIssued: number;
  totalVerified: number;
  canAssignAgencies: boolean;
  campaigns: CampaignRow[];
}) {
  const isViewOnly = useReadOnly();
  const [search, setSearch] = useState("");
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filterAssetTypes = Array.from(new Set(campaigns.map((c) => c.assetType)));
  const allAgencies = Array.from(
    new Map(
      campaigns.flatMap((c) => c.agencies).map((a) => [a.id, a.name])
    ).entries()
  );

  const filtered = useMemo(() => {
    return campaigns.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.assetType.toLowerCase().includes(search.toLowerCase());
      const matchesAsset = assetFilter === "ALL" || c.assetType === assetFilter;
      const matchesAgency =
        agencyFilter === "ALL" || c.agencies.some((a) => a.id === agencyFilter);
      const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
      return matchesSearch && matchesAsset && matchesAgency && matchesStatus;
    });
  }, [campaigns, search, assetFilter, agencyFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">{brandName} — Brand Dashboard</h1>
          <p className="text-sm text-[#52525B]">
            Plan: <span className="font-medium text-[#18181B]">{planName}</span> · Generate unique-coded creatives and forward campaigns to Agencies.
          </p>
        </div>
        {!isViewOnly && (
          <div className="flex items-center gap-2">
            <Link href="/brand/creatives">
              <Button variant="primary" size="sm">
                <QrCode className="w-3.5 h-3.5" />
                <span>Generate Coded Creatives</span>
              </Button>
            </Link>
            {canAssignAgencies && (
              <Link href="/brand/agencies">
                <Button variant="outline" size="sm">
                  <Users className="w-3.5 h-3.5" />
                  <span>Assign Agency</span>
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Assigned Assets Breakdown (View-Only Table) */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E4E4E7] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#18181B]">Assigned Asset Tasks Breakdown</h2>
            <p className="text-[11px] text-[#52525B]">
              View-only asset-wise credit allocation granted by NoBrokerHood Admin
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-[#18181B] px-2.5 py-1 rounded bg-[#FAFAFA] border border-[#E4E4E7]">
            Total Credits: {totalCredits.toLocaleString()}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2 px-4">Asset Type</th>
                <th className="py-2 px-3">Campaigns</th>
                <th className="py-2 px-3">Assigned Credits</th>
                <th className="py-2 px-4 text-right">Codes Issued</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {Object.entries(
                campaigns.reduce<Record<string, { count: number; credits: number; codes: number }>>(
                  (acc, c) => {
                    if (!acc[c.assetType]) acc[c.assetType] = { count: 0, credits: 0, codes: 0 };
                    acc[c.assetType].count += 1;
                    acc[c.assetType].credits += c.totalTarget;
                    acc[c.assetType].codes += c.codesIssued;
                    return acc;
                  },
                  {}
                )
              ).map(([asset, row]) => (
                <tr key={asset} className="hover:bg-[#FAFAFA]">
                  <td className="py-2.5 px-4 font-semibold text-[#18181B]">{asset}</td>
                  <td className="py-2.5 px-3 font-mono-tabular text-[#52525B]">{row.count}</td>
                  <td className="py-2.5 px-3 font-mono-tabular font-semibold text-[#FD3752]">
                    {row.credits.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-[#18181B]">
                    {row.codes.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 3 KPI Cards Below */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Active Campaigns</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#FD3752] mt-1">
            {campaigns.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Unique Codes Issued</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#18181B] mt-1">
            {totalCodesIssued.toLocaleString()}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Verified Proofs</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#15803D] mt-1">
            {totalVerified.toLocaleString()}
          </p>
        </Card>
      </div>

      {/* Campaigns Table with Filters (matching Super Admin) */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-[#18181B]">
            Your OOH Campaigns ({filtered.length})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <div className="relative">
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
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md cursor-pointer"
            >
              <option value="ALL">All Asset Types</option>
              {filterAssetTypes.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>

            <select
              value={agencyFilter}
              onChange={(e) => setAgencyFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md cursor-pointer"
            >
              <option value="ALL">All Agencies</option>
              {allAgencies.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Campaign & Asset</th>
                <th className="py-2.5 px-3">Target Units</th>
                <th className="py-2.5 px-3">Codes Issued</th>
                <th className="py-2.5 px-3">Assigned Agency</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#52525B]">
                    No campaigns match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <Link
                        href={`/brand/campaigns/${c.id}`}
                        className="font-semibold text-[#18181B] hover:text-[#FD3752] block"
                      >
                        {c.name}
                      </Link>
                      <p className="text-[11px] text-[#52525B]">{c.assetType}</p>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular font-medium">
                      {c.totalTarget.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular">
                      {c.codesIssued} / {c.totalTarget}
                    </td>
                    <td className="py-3 px-3 text-[#52525B]">
                      {c.agencies.length === 0
                        ? "Not assigned yet"
                        : c.agencies.map((a) => `${a.name} (${a.units})`).join(", ")}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                      {formatDate(c.startDate)} – {formatDate(c.endDate)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
