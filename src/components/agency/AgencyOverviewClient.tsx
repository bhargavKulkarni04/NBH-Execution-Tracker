"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, QrCode, Link2, Trash2, Search } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface CampaignRow {
  id: string;
  name: string;
  brandName: string;
  assetType: string;
  allocatedUnits: number;
  codesIssued: number;
  uploadsCount: number;
  startDate: string;
  endDate: string;
  status: string;
}

export function AgencyOverviewClient({
  agencyName,
  totalCredits,
  remainingCredits,
  assetTypes,
  brands,
  canWorkWithBrands,
  canCreateFieldLinks,
  campaigns,
}: {
  agencyName: string;
  totalCredits: number;
  remainingCredits: number;
  assetTypes: string[];
  brands: { id: string; name: string }[];
  canWorkWithBrands: boolean;
  canCreateFieldLinks: boolean;
  campaigns: CampaignRow[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("ALL");
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [newCamp, setNewCamp] = useState({
    name: "",
    brandId: brands[0]?.id ?? "",
    trackingMode: "MOVING",
    startDate: "2026-12-16",
    endDate: "2027-01-16",
  });
  const [assetGrants, setAssetGrants] = useState<{ assetType: string; credits: number }[]>([
    { assetType: assetTypes[0] ?? "Auto hood", credits: Math.min(100, Math.max(1, remainingCredits)) },
  ]);

  const totalCodes = campaigns.reduce((s, c) => s + c.codesIssued, 0);
  const totalUploads = campaigns.reduce((s, c) => s + c.uploadsCount, 0);

  const filterBrands = Array.from(new Set(campaigns.map((c) => c.brandName)));
  const filterAssets = Array.from(new Set(campaigns.map((c) => c.assetType)));

  const filtered = useMemo(() => {
    return campaigns.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.brandName.toLowerCase().includes(search.toLowerCase()) ||
        c.assetType.toLowerCase().includes(search.toLowerCase());
      const matchesBrand = brandFilter === "ALL" || c.brandName === brandFilter;
      const matchesAsset = assetFilter === "ALL" || c.assetType === assetFilter;
      const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
      return matchesSearch && matchesBrand && matchesAsset && matchesStatus;
    });
  }, [campaigns, search, brandFilter, assetFilter, statusFilter]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/agency/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newCamp,
          assetGrants: assetGrants.map((g) => ({
            assetType: g.assetType,
            credits: Number(g.credits),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create campaign");
      setCreateOpen(false);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create campaign");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">{agencyName} — Agency Dashboard</h1>
          <p className="text-sm text-[#52525B]">
            Create campaigns within your granted credits, generate unique-coded creatives, and manage field links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {remainingCredits > 0 && brands.length > 0 && (
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>New Campaign ({remainingCredits} credits left)</span>
            </Button>
          )}
          <Link href="/agency/creatives">
            <Button variant="outline" size="sm">
              <QrCode className="w-3.5 h-3.5" />
              <span>Creative Generator</span>
            </Button>
          </Link>
          {canCreateFieldLinks && (
            <Link href="/agency/links">
              <Button variant="outline" size="sm">
                <Link2 className="w-3.5 h-3.5" />
                <span>Field Links</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Strip (Read-Only Credits) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Credits Granted (Fixed)</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#18181B] mt-1">
            {totalCredits.toLocaleString()}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Active Campaigns</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#FD3752] mt-1">
            {campaigns.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Unique Codes Issued</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#18181B] mt-1">
            {totalCodes.toLocaleString()}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#52525B]">Field Uploads</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#15803D] mt-1">
            {totalUploads.toLocaleString()}
          </p>
        </Card>
      </div>

      {/* Campaigns Table */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#18181B]">
              Your OOH Campaigns ({filtered.length})
            </h2>
            {canWorkWithBrands && brands.length === 0 && remainingCredits > 0 && (
              <Link href="/agency/brands" className="text-xs font-medium text-[#FD3752] hover:underline">
                + Add a Client Brand first to launch campaigns →
              </Link>
            )}
          </div>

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
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md cursor-pointer"
            >
              <option value="ALL">All Brands</option>
              {filterBrands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <select
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md cursor-pointer"
            >
              <option value="ALL">All Asset Types</option>
              {filterAssets.map((a) => (
                <option key={a} value={a}>{a}</option>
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
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Campaign</th>
                <th className="py-2.5 px-3">Brand</th>
                <th className="py-2.5 px-3">Asset Type</th>
                <th className="py-2.5 px-3">Allocated Units</th>
                <th className="py-2.5 px-3">Codes Issued</th>
                <th className="py-2.5 px-3">Uploads</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#52525B]">
                    No campaigns match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <Link
                        href={`/agency/campaigns/${c.id}`}
                        className="font-semibold text-[#18181B] hover:text-[#FD3752] block"
                      >
                        {c.name}
                      </Link>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#18181B]">{c.brandName}</td>
                    <td className="py-3 px-3 text-[#52525B]">{c.assetType}</td>
                    <td className="py-3 px-3 font-mono-tabular font-medium">
                      {c.allocatedUnits.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular">{c.codesIssued}</td>
                    <td className="py-3 px-3 font-mono-tabular text-[#15803D] font-semibold">
                      {c.uploadsCount}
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Campaign (Using Agency Credits)"
        subtitle={`You have ${remainingCredits.toLocaleString()} credits available.`}
      >
        <form onSubmit={handleCreateCampaign} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Campaign Name</label>
            <input
              required
              placeholder="e.g., Client Q1 Auto Drive"
              value={newCamp.name}
              onChange={(e) => setNewCamp({ ...newCamp, name: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Client Brand</label>
            <select
              value={newCamp.brandId}
              onChange={(e) => setNewCamp({ ...newCamp, brandId: e.target.value })}
              className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#18181B]">
                Assets & Credits (Total:{" "}
                <span className="font-mono-tabular text-[#FD3752]">
                  {assetGrants.reduce((s, g) => s + Number(g.credits || 0), 0)}
                </span>{" "}
                / {remainingCredits})
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const list =
                    assetTypes.length > 0
                      ? assetTypes
                      : ["Auto hood", "Cab headrest", "Billboard", "Bus", "Train", "Shop board"];
                  const used = new Set(assetGrants.map((g) => g.assetType));
                  const nextAsset = list.find((a) => !used.has(a)) ?? list[0];
                  setAssetGrants([...assetGrants, { assetType: nextAsset, credits: 50 }]);
                }}
              >
                <Plus className="w-3 h-3" /> Add Asset
              </Button>
            </div>
            <div className="space-y-2">
              {assetGrants.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={row.assetType}
                    onChange={(e) => {
                      const next = [...assetGrants];
                      next[idx].assetType = e.target.value;
                      setAssetGrants(next);
                    }}
                    className="flex-1 h-8 px-2.5 text-xs border border-[#E4E4E7] rounded-md bg-white"
                  >
                    {(assetTypes.length > 0
                      ? assetTypes
                      : ["Auto hood", "Cab headrest", "Billboard", "Bus", "Train", "Shop board"]
                    ).map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={row.credits}
                    onChange={(e) => {
                      const next = [...assetGrants];
                      next[idx].credits = Number(e.target.value);
                      setAssetGrants(next);
                    }}
                    className="w-28 h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                  />
                  {assetGrants.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setAssetGrants(assetGrants.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Creating..." : "Create Campaign"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
