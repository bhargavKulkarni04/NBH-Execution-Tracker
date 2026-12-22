"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, QrCode, Link2, Trash2, Search, Building2, Share2, Copy, Check, AlertTriangle } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";
import { formatDate } from "@/lib/utils";

interface CampaignRow {
  id: string;
  name: string;
  brandId?: string | null;
  brandName: string;
  assetType: string;
  allocatedUnits: number;
  codesIssued: number;
  uploadsCount: number;
  verifiedCount?: number;
  flaggedCount?: number;
  rejectedCount?: number;
  startDate: string;
  endDate: string;
  status: string;
}

interface FlaggedSub {
  id: string;
  campaignId: string;
  campaignName: string;
  executorName: string;
  status: string;
  aiScore: number;
  reason: string;
  imageUrl: string;
  capturedAt: string;
}

export function AgencyOverviewClient({
  agencyName,
  totalCredits,
  remainingCredits,
  assetTypes,
  brands,
  canWorkWithBrands,
  canCreateFieldLinks,
  flaggedSubmissions = [],
  campaigns,
}: {
  agencyName: string;
  totalCredits: number;
  remainingCredits: number;
  assetTypes: string[];
  brands: { id: string; name: string }[];
  canWorkWithBrands: boolean;
  canCreateFieldLinks: boolean;
  flaggedSubmissions?: FlaggedSub[];
  campaigns: CampaignRow[];
}) {
  const router = useRouter();
  const isViewOnly = useReadOnly();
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
  const [assignCamp, setAssignCamp] = useState<CampaignRow | null>(null);
  const [assignBrandId, setAssignBrandId] = useState("");
  const [inlineBrand, setInlineBrand] = useState({
    name: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    loginPassword: Math.random().toString(36).slice(-8),
  });
  const [shareBrand, setShareBrand] = useState<{
    name: string;
    contactName: string;
    contactPhone: string;
    loginId: string;
    loginPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleAssignBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCamp) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/agency/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: assignCamp.id,
          brandId: assignBrandId === "__NEW__" ? undefined : assignBrandId || undefined,
          newBrand: assignBrandId === "__NEW__" ? inlineBrand : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign brand");
      setAssignCamp(null);
      if (assignBrandId === "__NEW__" && data.brand) {
        setShareBrand(data.brand);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to assign brand");
    } finally {
      setSubmitting(false);
    }
  };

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
          {!isViewOnly && remainingCredits > 0 && brands.length > 0 && (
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

      {/* Flagged & Rejected Proof Alerts */}
      {flaggedSubmissions.length > 0 && (
        <Card className="p-4 border-[#FDE68A] bg-[#FFFBEB]/50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" />
              <h2 className="text-sm font-semibold text-[#18181B]">
                Live Proof Alerts — Needs Retake / Review ({flaggedSubmissions.length})
              </h2>
            </div>
            <span className="text-[11px] text-[#92400E]">Click any item to open campaign proofs</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {flaggedSubmissions.map((fs) => (
              <Link
                key={fs.id}
                href={`/agency/campaigns/${fs.campaignId}`}
                className="p-2.5 rounded-lg bg-white border border-[#E4E4E7] hover:border-[#FD3752] flex items-center gap-3 text-xs transition-colors"
              >
                <img
                  src={fs.imageUrl}
                  alt={fs.campaignName}
                  className="w-12 h-12 rounded object-contain bg-zinc-950 border border-[#E4E4E7] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#18181B] truncate">{fs.campaignName}</span>
                    <StatusBadge status={fs.status} />
                  </div>
                  <p className="text-[11px] text-[#52525B] truncate">
                    Executor: {fs.executorName} · AI {fs.aiScore}%
                  </p>
                  <p className="text-[11px] text-[#B45309] truncate mt-0.5">{fs.reason}</p>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}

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
                    <td className="py-3 px-3 font-medium text-[#18181B]">
                      <div className="flex items-center gap-2">
                        <span>{c.brandName}</span>
                        {!c.brandId && canWorkWithBrands && !isViewOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              setAssignCamp(c);
                              setAssignBrandId("");
                              setError("");
                            }}
                            className="text-[11px] font-semibold text-[#FD3752] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                          >
                            <Building2 className="w-3 h-3" />
                            Assign Brand
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#52525B]">{c.assetType}</td>
                    <td className="py-3 px-3 font-mono-tabular font-medium">
                      {c.allocatedUnits.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular">{c.codesIssued}</td>
                    <td className="py-3 px-3 font-mono-tabular">
                      <span className="font-semibold text-[#15803D]">
                        {c.verifiedCount ?? 0}/{c.allocatedUnits}
                      </span>
                      {(c.flaggedCount ?? 0) > 0 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] text-[10px] font-semibold">
                          {c.flaggedCount} flagged
                        </span>
                      )}
                      {(c.rejectedCount ?? 0) > 0 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#DC2626] text-[10px] font-semibold">
                          {c.rejectedCount} rejected
                        </span>
                      )}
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

      {/* Assign Client Brand Modal (matches NBH Admin inline pattern) */}
      <Modal
        open={!!assignCamp}
        onClose={() => setAssignCamp(null)}
        title={`Assign Client Brand — ${assignCamp?.name ?? ""}`}
        subtitle="Link this allotted asset task to a Client Brand (View-Only Portal Access)."
      >
        <form onSubmit={handleAssignBrand} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">
              Select Client Brand
            </label>
            <select
              required
              value={assignBrandId}
              onChange={(e) => setAssignBrandId(e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
            >
              <option value="">Choose a Brand...</option>
              <option value="__NEW__">+ Create New Client Brand inline...</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {assignBrandId === "__NEW__" && (
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-[#18181B]">
                  New Client Brand Details & Credentials
                </p>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                  View Only Access
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Brand Name (e.g., Swiggy)"
                  value={inlineBrand.name}
                  onChange={(e) => setInlineBrand({ ...inlineBrand, name: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="Contact Name"
                  value={inlineBrand.contactName}
                  onChange={(e) => setInlineBrand({ ...inlineBrand, contactName: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="Phone (WhatsApp)"
                  value={inlineBrand.contactPhone}
                  onChange={(e) => setInlineBrand({ ...inlineBrand, contactPhone: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  type="email"
                  placeholder="Email (Login ID)"
                  value={inlineBrand.contactEmail}
                  onChange={(e) => setInlineBrand({ ...inlineBrand, contactEmail: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="Password"
                  value={inlineBrand.loginPassword}
                  onChange={(e) => setInlineBrand({ ...inlineBrand, loginPassword: e.target.value })}
                  className="h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAssignCamp(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Assigning..." : "Assign to Brand"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Share Client Brand View-Only Access Modal */}
      <Modal
        open={!!shareBrand}
        onClose={() => setShareBrand(null)}
        title={`Brand View-Only Access — ${shareBrand?.name ?? ""}`}
        subtitle="Share these credentials so the Brand can log in at /brand-login and monitor live execution."
      >
        {shareBrand && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2 text-xs font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-[#52525B]">Login URL:</span>
                <span className="font-semibold text-[#18181B]">/brand-login</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Login ID:</span>
                <span className="font-semibold text-[#18181B]">{shareBrand.loginId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Password:</span>
                <span className="font-semibold text-[#18181B]">{shareBrand.loginPassword}</span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `Portal: ${window.location.origin}/brand-login\nLogin ID: ${shareBrand.loginId}\nPassword: ${shareBrand.loginPassword}`
                  );
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied!" : "Copy Details"}</span>
              </Button>
              <a
                href={`https://wa.me/${shareBrand.contactPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                  `Hi ${shareBrand.contactName}, your NoBrokerHood OOH Brand Portal (View-Only) is ready:\nURL: ${window.location.origin}/brand-login\nLogin ID: ${shareBrand.loginId}\nPassword: ${shareBrand.loginPassword}`
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                <Button variant="primary">
                  <Share2 className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                </Button>
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
