"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Coins, History, Power, Search, Share2, Copy, Check, Pencil } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";

interface LedgerItem {
  id: string;
  delta: number;
  reason: string;
  actor: string;
  createdAt: string;
}

interface BrandItem {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  planName: string;
  loginId: string;
  loginPassword: string;
  totalCredits: number;
  usedCredits: number;
  allowedModes: string;
  status: string;
  campaignsCount: number;
  planExpiresAt: string | null;
  ledger: LedgerItem[];
}

export function BrandsClient({
  brands,
  assetTypes,
  agencies,
  openCreateOnLoad,
}: {
  brands: BrandItem[];
  assetTypes: string[];
  agencies: { id: string; name: string }[];
  openCreateOnLoad?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(!!openCreateOnLoad);
  const [topupBrand, setTopupBrand] = useState<BrandItem | null>(null);
  const [editBrand, setEditBrand] = useState<BrandItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    planName: "",
  });
  const [ledgerBrand, setLedgerBrand] = useState<BrandItem | null>(null);
  const [shareBrand, setShareBrand] = useState<BrandItem | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    planName: "OOH Growth",
    loginId: "",
    loginPassword: Math.random().toString(36).slice(-8),
    totalCredits: 500,
    allowedModes: "BOTH",
    grantCampaign: true,
    campaignName: "",
    assetType: assetTypes[0] ?? "Auto hood",
    trackingMode: "MOVING",
    startDate: "2026-12-15",
    endDate: "2027-01-15",
    geofenceRadius: 150,
    requirePlateOcr: true,
    agencyId: agencies[0]?.id ?? "",
  });

  const [topupDelta, setTopupDelta] = useState(500);
  const [topupReason, setTopupReason] = useState("Q1 Credit Top-Up");

  const filtered = brands.filter(
    (b) =>
      b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.contactName.toLowerCase().includes(search.toLowerCase()) ||
      b.planName.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          loginId: form.loginId || form.contactEmail,
          totalCredits: Number(form.totalCredits),
          geofenceRadius: Number(form.geofenceRadius),
        }),
      });
      const created = await res.json();
      if (!res.ok) throw new Error("Please check all brand fields.");
      setCreateOpen(false);
      router.refresh();
      // Open Share Access modal immediately so Super Admin can send ID/Password on WhatsApp
      setShareBrand({
        ...created,
        campaignsCount: form.grantCampaign ? 1 : 0,
        ledger: [],
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to onboard brand");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topupBrand) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/brands", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: topupBrand.id,
          action: "TOPUP",
          delta: Number(topupDelta),
          reason: topupReason,
        }),
      });
      if (res.ok) {
        setTopupBrand(null);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (brand: BrandItem) => {
    setTogglingId(brand.id);
    try {
      await fetch("/api/admin/brands", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: brand.id, action: "TOGGLE_STATUS" }),
      });
      router.refresh();
    } finally {
      setTogglingId(null);
    }
  };

  const openEdit = (b: BrandItem) => {
    setEditBrand(b);
    setEditForm({
      name: b.name,
      contactName: b.contactName,
      contactEmail: b.contactEmail,
      contactPhone: b.contactPhone,
      planName: b.planName,
    });
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBrand) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/brands", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editBrand.id, action: "EDIT", ...editForm }),
      });
      if (res.ok) {
        setEditBrand(null);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = (b: BrandItem) => {
    const text = `NoBrokerHood Brand Portal Access\nBrand: ${b.name}\nPortal: ${window.location.origin}/brand\nLogin ID: ${b.loginId || b.contactEmail}\nPassword: ${b.loginPassword}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsappUrl = (b: BrandItem) => {
    const phone = b.contactPhone.replace(/[^0-9]/g, "");
    const text = encodeURIComponent(
      `Hi ${b.contactName}, your NoBrokerHood OOH Brand Portal is ready!\n\nPortal: ${window.location.origin}/brand\nLogin ID: ${b.loginId || b.contactEmail}\nPassword: ${b.loginPassword}\nCredits Granted: ${b.totalCredits}\n\nYou can now log in and assign campaigns to your agencies.`
    );
    return `https://wa.me/${phone}?text=${text}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Brands & Credit Plans</h1>
          <p className="text-sm text-[#52525B]">
            Onboard Brands, grant OOH assets/campaigns in one step, and share login credentials via WhatsApp.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Onboard Brand</span>
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] flex items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search brand, POC, or plan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <span className="text-xs text-[#52525B] font-mono-tabular">
            {filtered.length} brands
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Brand & Contact</th>
                <th className="py-2.5 px-3">Plan & Expiry</th>
                <th className="py-2.5 px-3">Credits (Used / Total)</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#52525B]">
                    No brands onboarded yet. Click <strong>Onboard Brand</strong> to get started.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const remaining = b.totalCredits - b.usedCredits;
                  const pct = Math.min(
                    100,
                    Math.round((b.usedCredits / Math.max(1, b.totalCredits)) * 100)
                  );
                  return (
                    <tr key={b.id} className="hover:bg-[#FAFAFA]">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#18181B]">{b.name}</p>
                        <p className="text-[11px] text-[#52525B]">
                          {b.contactName} · {b.contactPhone}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-[#18181B]">{b.planName}</p>
                        <p className="text-[11px] text-[#52525B] font-mono-tabular">
                          Exp: {formatDate(b.planExpiresAt)}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-semibold text-[#18181B]">
                            {b.usedCredits.toLocaleString()} / {b.totalCredits.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-[#15803D] font-mono-tabular">
                            ({remaining.toLocaleString()} left)
                          </span>
                        </div>
                        <div className="w-32 h-1.5 bg-[#F4F4F5] rounded-full mt-1 overflow-hidden">
                          <div
                            className="h-full bg-[#FD3752] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShareBrand(b)}
                            title="Share Login ID & Password"
                          >
                            <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                            <span>Share Access</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setTopupBrand(b)}
                            title="Add Credits"
                          >
                            <Coins className="w-3.5 h-3.5 text-[#FD3752]" />
                            <span>Top-Up</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(b)}
                            title="Edit Brand"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setLedgerBrand(b)}
                            title="View Credit Ledger"
                          >
                            <History className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant={b.status === "ACTIVE" ? "outline" : "danger"}
                            size="sm"
                            disabled={togglingId === b.id}
                            onClick={() => handleToggleStatus(b)}
                            title={b.status === "ACTIVE" ? "Suspend Brand" : "Activate Brand"}
                          >
                            <Power
                              className={`w-3.5 h-3.5 ${
                                b.status === "ACTIVE" ? "text-[#16A34A]" : "text-white"
                              }`}
                            />
                            <span>{b.status === "ACTIVE" ? "Active" : "Suspended"}</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Combined Onboard Brand + Grant Campaign Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Onboard Brand & Grant Campaign"
        subtitle="Create Brand login credentials and optionally grant their OOH campaign/assets in one step."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Name</label>
              <input
                required
                placeholder="e.g., Royaloak"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Contact Name</label>
              <input
                required
                placeholder="Priya Nair"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Phone (WhatsApp)</label>
              <input
                required
                placeholder="+91 98450 00000"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Contact Email</label>
              <input
                required
                type="email"
                placeholder="marketing@brand.com"
                value={form.contactEmail}
                onChange={(e) =>
                  setForm({ ...form, contactEmail: e.target.value, loginId: e.target.value })
                }
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7]">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Login ID</label>
              <input
                required
                value={form.loginId}
                onChange={(e) => setForm({ ...form, loginId: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Password</label>
              <input
                required
                value={form.loginPassword}
                onChange={(e) => setForm({ ...form, loginPassword: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Target Units / Credits</label>
              <input
                required
                type="number"
                min={1}
                value={form.totalCredits}
                onChange={(e) => setForm({ ...form, totalCredits: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#18181B] cursor-pointer">
            <input
              type="checkbox"
              checked={form.grantCampaign}
              onChange={(e) => setForm({ ...form, grantCampaign: e.target.checked })}
              className="accent-[#FD3752]"
            />
            Grant OOH Campaign & Asset Type now (no need to create separately)
          </label>

          {form.grantCampaign && (
            <div className="space-y-3 p-3.5 rounded-lg border border-[#E4E4E7] bg-white">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">Campaign Name</label>
                  <input
                    required={form.grantCampaign}
                    placeholder="e.g., Royaloak Bengaluru Auto Drive"
                    value={form.campaignName}
                    onChange={(e) => setForm({ ...form, campaignName: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">Asset Type</label>
                  <select
                    value={form.assetType}
                    onChange={(e) => setForm({ ...form, assetType: e.target.value })}
                    className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
                  >
                    {(assetTypes.length > 0
                      ? assetTypes
                      : ["Auto hood", "Cab headrest", "Billboard", "Bus", "Train", "Shop board"]
                    ).map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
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
                  <label className="block text-xs font-medium text-[#18181B] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">End Date</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Creating..." : "Onboard Brand & Generate Access"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Share Brand Access (WhatsApp + Copy) Modal */}
      <Modal
        open={!!shareBrand}
        onClose={() => setShareBrand(null)}
        title={`Brand Portal Access — ${shareBrand?.name ?? ""}`}
        subtitle="Send these credentials to the Brand via WhatsApp so they can log in and assign Agencies."
      >
        {shareBrand && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2 text-xs font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-[#52525B]">Login ID:</span>
                <span className="font-semibold text-[#18181B]">
                  {shareBrand.loginId || shareBrand.contactEmail}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Password:</span>
                <span className="font-semibold text-[#18181B]">{shareBrand.loginPassword}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Credits:</span>
                <span className="font-semibold text-[#15803D]">{shareBrand.totalCredits}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 justify-end">
              <Button variant="outline" onClick={() => copyCredentials(shareBrand)}>
                {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied!" : "Copy Details"}</span>
              </Button>
              <a href={whatsappUrl(shareBrand)} target="_blank" rel="noreferrer">
                <Button variant="primary">
                  <Share2 className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                </Button>
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Top-Up Modal */}
      <Modal
        open={!!topupBrand}
        onClose={() => setTopupBrand(null)}
        title={`Top-Up Credits — ${topupBrand?.name ?? ""}`}
        subtitle="Adds execution credits and records an immutable ledger entry."
      >
        <form onSubmit={handleTopup} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Credits to Add</label>
            <input
              type="number"
              min={1}
              required
              value={topupDelta}
              onChange={(e) => setTopupDelta(Number(e.target.value))}
              className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Reason / Invoice Ref</label>
            <input
              required
              value={topupReason}
              onChange={(e) => setTopupReason(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTopupBrand(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Adding..." : "Confirm Top-Up"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Brand Modal */}
      <Modal
        open={!!editBrand}
        onClose={() => setEditBrand(null)}
        title={`Edit Brand — ${editBrand?.name ?? ""}`}
        subtitle="Update brand contact or plan details."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Name</label>
            <input
              required
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Contact Name</label>
              <input
                required
                value={editForm.contactName}
                onChange={(e) => setEditForm({ ...editForm, contactName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Phone</label>
              <input
                required
                value={editForm.contactPhone}
                onChange={(e) => setEditForm({ ...editForm, contactPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Email</label>
              <input
                required
                type="email"
                value={editForm.contactEmail}
                onChange={(e) => setEditForm({ ...editForm, contactEmail: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Plan Name</label>
              <input
                required
                value={editForm.planName}
                onChange={(e) => setEditForm({ ...editForm, planName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditBrand(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Credit Ledger Modal */}
      <Modal
        open={!!ledgerBrand}
        onClose={() => setLedgerBrand(null)}
        title={`Credit Ledger — ${ledgerBrand?.name ?? ""}`}
        subtitle="Complete audit trail of plan credits and campaign deductions."
        maxWidth="max-w-xl"
      >
        <div className="divide-y divide-[#E4E4E7]">
          {ledgerBrand?.ledger.map((item) => (
            <div key={item.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-medium text-[#18181B]">{item.reason}</p>
                <p className="text-[11px] text-[#52525B]">
                  {item.actor} · {formatDateTime(item.createdAt)}
                </p>
              </div>
              <span
                className={`font-mono-tabular font-semibold ${
                  item.delta > 0 ? "text-[#15803D]" : "text-[#B91C1C]"
                }`}
              >
                {item.delta > 0 ? `+${item.delta}` : item.delta}
              </span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
