"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, ArrowUpRight, Search } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface CampaignSummary {
  id: string;
  name: string;
  brandName: string;
  assetType: string;
  trackingMode: string;
  totalTarget: number;
  approvedCount: number;
  flaggedCount: number;
  rejectedCount: number;
  agencies: string[];
  startDate: string;
  endDate: string;
  status: string;
}

export function CampaignsClient({
  campaigns,
  brands,
  agencies,
  openCreateOnLoad,
}: {
  campaigns: CampaignSummary[];
  brands: { id: string; name: string; remainingCredits: number }[];
  agencies: { id: string; name: string }[];
  openCreateOnLoad?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(!!openCreateOnLoad);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    brandId: brands[0]?.id ?? "",
    assetType: "Auto Branding",
    trackingMode: "MOVING",
    totalTarget: 250,
    startDate: "2026-12-15",
    endDate: "2027-01-15",
    referenceCreativeUrl: "",
    geofenceRadius: 150,
    requirePlateOcr: true,
    agencyId: agencies[0]?.id ?? "",
  });

  const filtered = campaigns.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.brandName.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          totalTarget: Number(form.totalTarget),
          geofenceRadius: Number(form.geofenceRadius),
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Campaigns Control</h1>
          <p className="text-sm text-[#52525B]">
            Monitor all Brand-created campaigns or launch one on behalf of a Brand.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Create Campaign</span>
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] flex items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search campaigns..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <span className="text-xs text-[#52525B] font-mono-tabular">
            {filtered.length} campaigns
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Campaign / Brand</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Assigned Agencies</th>
                <th className="py-2.5 px-3">Verified / Target</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] text-xs">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAFAFA]">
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
                    {c.agencies.join(", ") || "Unassigned"}
                  </td>
                  <td className="py-3 px-3 font-mono-tabular">
                    <span className="font-semibold text-[#18181B]">
                      {c.approvedCount} / {c.totalTarget}
                    </span>
                    {c.flaggedCount > 0 && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309]">
                        {c.flaggedCount} flagged
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                    {formatDate(c.startDate)} – {formatDate(c.endDate)}
                  </td>
                  <td className="py-3 px-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      href={`/admin/campaigns/${c.id}`}
                      className="inline-flex items-center gap-1 font-medium text-[#FD3752] hover:underline"
                    >
                      Details <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Campaign Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Campaign (On Behalf of Brand)"
        subtitle="Deducts credits from the selected Brand and assigns an Agency."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          {error && (
            <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2.5 rounded">{error}</p>
          )}
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Campaign Name</label>
            <input
              required
              placeholder="e.g., Royaloak Bengaluru Society Standees"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand</label>
              <select
                value={form.brandId}
                onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.remainingCredits} left)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Assign Agency</label>
              <select
                value={form.agencyId}
                onChange={(e) => setForm({ ...form, agencyId: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              >
                {agencies.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Asset Type</label>
              <select
                value={form.assetType}
                onChange={(e) => setForm({ ...form, assetType: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
              >
                <option value="Auto Branding">Auto Branding</option>
                <option value="Billboard / Hoarding">Billboard / Hoarding</option>
                <option value="Bus Shelter">Bus Shelter</option>
                <option value="Pole Kiosk">Pole Kiosk</option>
                <option value="Cab / Transit">Cab / Transit</option>
                <option value="Metro / Mall Branding">Metro / Mall Branding</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Tracking Mode</label>
              <select
                value={form.trackingMode}
                onChange={(e) => setForm({ ...form, trackingMode: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
              >
                <option value="MOVING">Moving / Transit</option>
                <option value="FIXED">Fixed OOH Location</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Target Units</label>
              <input
                type="number"
                min={1}
                required
                value={form.totalTarget}
                onChange={(e) => setForm({ ...form, totalTarget: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Start Date</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">End Date</label>
              <input
                type="date"
                required
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Geofence (m)</label>
              <input
                type="number"
                min={50}
                value={form.geofenceRadius}
                onChange={(e) => setForm({ ...form, geofenceRadius: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#18181B] pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requirePlateOcr}
              onChange={(e) => setForm({ ...form, requirePlateOcr: e.target.checked })}
              className="accent-[#FD3752]"
            />
            Require Vehicle Number Plate / Asset ID OCR (prevents duplicate vehicle clicks)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Launching..." : "Launch Campaign"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
