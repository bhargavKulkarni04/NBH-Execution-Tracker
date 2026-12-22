"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Coins, History, Power, Search, Share2, Copy, Check, Pencil, Trash2 } from "lucide-react";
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
  canAssignAgencies: boolean;
  canCreateFieldLinks: boolean;
  accessLevel: string;
  status: string;
  campaignsCount: number;
  campaigns: { id: string; name: string; assetType: string; totalTarget: number }[];
  planExpiresAt: string | null;
  ledger: LedgerItem[];
}

interface AgencyRow {
  id: string;
  name: string;
  pocName: string;
  pocPhone: string;
  pocEmail: string;
  city: string;
  loginId: string;
  loginPassword: string;
  totalCredits: number;
  canWorkWithBrands: boolean;
  canSubAssignAgencies: boolean;
  canCreateFieldLinks: boolean;
  accessLevel: string;
  tasks: { id: string; name: string; assetType: string; allocatedUnits: number }[];
  status: string;
}

export function BrandsClient({
  brands,
  assetTypes,
  agencies,
  openCreateOnLoad,
}: {
  brands: BrandItem[];
  assetTypes: string[];
  agencies: AgencyRow[];
  openCreateOnLoad?: boolean;
}) {
  const router = useRouter();
  const [listTab, setListTab] = useState<"BRANDS" | "AGENCIES">("BRANDS");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(!!openCreateOnLoad);
  const [onboardType, setOnboardType] = useState<"BRAND" | "AGENCY">("BRAND");
  const [agencyForm, setAgencyForm] = useState({
    name: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "Bengaluru",
    loginId: "",
    loginPassword: Math.random().toString(36).slice(-8),
    totalCredits: 500,
    canWorkWithBrands: true,
    canSubAssignAgencies: false,
    canCreateFieldLinks: true,
    accessLevel: "EDIT",
  });
  const [agencyAssetGrants, setAgencyAssetGrants] = useState<{ assetType: string; credits: number }[]>([]);
  const [inlineAgency, setInlineAgency] = useState({
    name: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "Bengaluru",
    loginId: "",
    loginPassword: Math.random().toString(36).slice(-8),
  });
  const [shareAgency, setShareAgency] = useState<AgencyRow | null>(null);
  const [topupBrand, setTopupBrand] = useState<BrandItem | null>(null);
  const [editBrand, setEditBrand] = useState<BrandItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    planName: "",
    loginId: "",
    loginPassword: "",
    planExpiresAt: "",
    canAssignAgencies: true,
    canCreateFieldLinks: false,
    accessLevel: "EDIT",
    agencyId: "",
  });
  const [editAssetGrants, setEditAssetGrants] = useState<{ assetType: string; credits: number }[]>([]);
  const [editInlineAgency, setEditInlineAgency] = useState({
    name: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "Bengaluru",
    loginId: "",
    loginPassword: Math.random().toString(36).slice(-8),
  });
  const [editAgency, setEditAgency] = useState<AgencyRow | null>(null);
  const [editAgencyForm, setEditAgencyForm] = useState({
    name: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "",
    loginId: "",
    loginPassword: "",
    canWorkWithBrands: true,
    canSubAssignAgencies: false,
    canCreateFieldLinks: true,
    accessLevel: "EDIT",
  });
  const [editAgencyGrants, setEditAgencyGrants] = useState<{ assetType: string; credits: number }[]>([]);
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
    canAssignAgencies: true,
    canCreateFieldLinks: false,
    accessLevel: "EDIT",
    grantCampaign: false,
    campaignName: "",
    assetType: assetTypes[0] ?? "Auto hood",
    trackingMode: "MOVING",
    startDate: "2026-12-15",
    endDate: "2027-01-15",
    geofenceRadius: 150,
    requirePlateOcr: true,
    agencyId: "",
  });

  const [assetGrants, setAssetGrants] = useState<{ assetType: string; credits: number }[]>([]);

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
      const totalFromGrants = assetGrants.reduce((s, g) => s + Number(g.credits || 0), 0);
      const res = await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          loginId: form.loginId || form.contactEmail,
          totalCredits: assetGrants.length > 0 ? totalFromGrants : Number(form.totalCredits),
          assetGrants: assetGrants.length > 0 ? assetGrants : undefined,
          geofenceRadius: Number(form.geofenceRadius),
          agencyId: form.agencyId === "__NEW__" ? undefined : form.agencyId,
          newAgency: form.agencyId === "__NEW__" ? inlineAgency : undefined,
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

  const handleCreateAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const totalFromGrants = agencyAssetGrants.reduce((s, g) => s + Number(g.credits || 0), 0);
      const res = await fetch("/api/admin/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...agencyForm,
          loginId: agencyForm.loginId || agencyForm.pocEmail,
          totalCredits: agencyAssetGrants.length > 0 ? totalFromGrants : Number(agencyForm.totalCredits),
          assetGrants: agencyAssetGrants.length > 0 ? agencyAssetGrants : undefined,
        }),
      });
      if (!res.ok) throw new Error("Please check all agency fields.");
      setAgencyAssetGrants([]);
      setCreateOpen(false);
      setListTab("AGENCIES");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to onboard agency");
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
      loginId: b.loginId || b.contactEmail,
      loginPassword: b.loginPassword,
      planExpiresAt: b.planExpiresAt ? b.planExpiresAt.slice(0, 10) : "",
      canAssignAgencies: b.canAssignAgencies,
      canCreateFieldLinks: b.canCreateFieldLinks,
      accessLevel: b.accessLevel || "EDIT",
      agencyId: "",
    });
    setEditAssetGrants([]);
  };

  const openEditAgency = (a: AgencyRow) => {
    setEditAgency(a);
    setEditAgencyForm({
      name: a.name,
      pocName: a.pocName,
      pocPhone: a.pocPhone,
      pocEmail: a.pocEmail,
      city: a.city,
      loginId: a.loginId || a.pocEmail,
      loginPassword: a.loginPassword,
      canWorkWithBrands: a.canWorkWithBrands,
      canSubAssignAgencies: a.canSubAssignAgencies,
      canCreateFieldLinks: a.canCreateFieldLinks,
      accessLevel: a.accessLevel || "EDIT",
    });
    setEditAgencyGrants([]);
  };

  const handleDeleteBrand = async (id: string) => {
    const res = await fetch(`/api/admin/brands?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  };

  const handleToggleAgencyStatus = async (id: string) => {
    await fetch("/api/admin/agencies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "TOGGLE_STATUS" }),
    });
    router.refresh();
  };

  const handleDeleteAgency = async (id: string) => {
    const res = await fetch(`/api/admin/agencies?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBrand) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/brands", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editBrand.id,
          action: "EDIT",
          ...editForm,
          assetGrants: editAssetGrants.length > 0 ? editAssetGrants : undefined,
          agencyId: editForm.agencyId === "__NEW__" ? undefined : editForm.agencyId || undefined,
          newAgency: editForm.agencyId === "__NEW__" ? editInlineAgency : undefined,
        }),
      });
      if (res.ok) {
        setEditBrand(null);
        setEditAssetGrants([]);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAgency) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/agencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editAgency.id,
          action: "EDIT",
          ...editAgencyForm,
          assetGrants: editAgencyGrants.length > 0 ? editAgencyGrants : undefined,
        }),
      });
      if (res.ok) {
        setEditAgency(null);
        setEditAgencyGrants([]);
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

  const copyAgencyCredentials = (a: AgencyRow) => {
    const text = `NoBrokerHood OOH Agency Portal\nURL: ${window.location.origin}/agency-login\nLogin ID: ${a.loginId || a.pocEmail}\nPassword: ${a.loginPassword}\nCredits Granted: ${a.totalCredits}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const agencyWhatsappUrl = (a: AgencyRow) => {
    const phone = a.pocPhone.replace(/[^0-9]/g, "");
    const text = encodeURIComponent(
      `Hi ${a.pocName}, your NoBrokerHood OOH Agency Portal is ready!\n\nPortal: ${window.location.origin}/agency-login\nLogin ID: ${a.loginId || a.pocEmail}\nPassword: ${a.loginPassword}\nCredits Granted: ${a.totalCredits}\n\nYou can now log in and manage your assigned campaigns.`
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
        <div className="p-4 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
              <button
                type="button"
                onClick={() => setListTab("BRANDS")}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${listTab === "BRANDS" ? "bg-white text-[#FD3752] shadow-xs" : "text-[#52525B]"
                  }`}
              >
                Brands ({brands.length})
              </button>
              <button
                type="button"
                onClick={() => setListTab("AGENCIES")}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${listTab === "AGENCIES" ? "bg-white text-[#FD3752] shadow-xs" : "text-[#52525B]"
                  }`}
              >
                Agencies ({agencies.length})
              </button>
            </div>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder={listTab === "BRANDS" ? "Search brand, POC, or plan..." : "Search agency, POC, or city..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>
          <span className="text-xs text-[#52525B] font-mono-tabular">
            {listTab === "BRANDS" ? `${filtered.length} brands` : `${agencies.length} agencies`}
          </span>
        </div>

        {listTab === "AGENCIES" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                  <th className="py-2.5 px-4">Agency & POC</th>
                  <th className="py-2.5 px-3">City</th>
                  <th className="py-2.5 px-3">Credits Granted</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-xs">
                {agencies.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#52525B]">
                      No agencies onboarded yet. Click <strong>Onboard Brand</strong> → switch to <strong>Onboard Agency</strong>.
                    </td>
                  </tr>
                ) : (
                  agencies
                    .filter(
                      (a) =>
                        a.name.toLowerCase().includes(search.toLowerCase()) ||
                        a.city.toLowerCase().includes(search.toLowerCase())
                    )
                    .map((a) => (
                      <tr key={a.id} className="hover:bg-[#FAFAFA]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#18181B]">{a.name}</p>
                          <p className="text-[11px] text-[#52525B]">
                            {a.pocName} · {a.pocPhone}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-[#52525B]">{a.city}</td>
                        <td className="py-3 px-3 font-mono-tabular font-semibold">
                          {a.totalCredits.toLocaleString()}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setShareAgency(a)}
                              title="Share Agency Login ID & Password"
                            >
                              <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                              <span>Share Access</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditAgency(a)}
                              title="Edit Agency"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#52525B]" />
                            </Button>
                            <Button
                              variant={a.status === "ACTIVE" ? "outline" : "danger"}
                              size="sm"
                              onClick={() => handleToggleAgencyStatus(a.id)}
                            >
                              <Power
                                className={`w-3.5 h-3.5 ${a.status === "ACTIVE" ? "text-[#16A34A]" : "text-white"
                                  }`}
                              />
                              <span>{a.status === "ACTIVE" ? "Active" : "Suspended"}</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteAgency(a.id)}
                              title="Delete Agency"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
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
                                className={`w-3.5 h-3.5 ${b.status === "ACTIVE" ? "text-[#16A34A]" : "text-white"
                                  }`}
                              />
                              <span>{b.status === "ACTIVE" ? "Active" : "Suspended"}</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteBrand(b.id)}
                              title="Delete Brand"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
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
        )}
      </Card>

      {/* Combined Onboard Brand or Agency Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={onboardType === "BRAND" ? "Onboard Brand & Grant Campaign" : "Onboard Agency & Grant Credits"}
        subtitle="Super Admin decides who to onboard, their credits, and what they are allowed to do."
        maxWidth="max-w-2xl"
      >
        <div className="grid grid-cols-2 gap-2 mb-4 p-1 bg-[#F4F4F5] rounded-lg">
          {(["BRAND", "AGENCY"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setOnboardType(t)}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${onboardType === t ? "bg-white text-[#FD3752] shadow-xs" : "text-[#52525B]"
                }`}
            >
              {t === "BRAND" ? "Onboard Brand" : "Onboard Agency"}
            </button>
          ))}
        </div>

        {onboardType === "AGENCY" ? (
          <form onSubmit={handleCreateAgency} className="space-y-3.5">
            {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Name</label>
                <input
                  required
                  placeholder="e.g., MetroPulse Media"
                  value={agencyForm.name}
                  onChange={(e) => setAgencyForm({ ...agencyForm, name: e.target.value })}
                  className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">POC Name</label>
                <input
                  required
                  value={agencyForm.pocName}
                  onChange={(e) => setAgencyForm({ ...agencyForm, pocName: e.target.value })}
                  className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">Phone</label>
                <input
                  required
                  value={agencyForm.pocPhone}
                  onChange={(e) => setAgencyForm({ ...agencyForm, pocPhone: e.target.value })}
                  className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={agencyForm.pocEmail}
                  onChange={(e) =>
                    setAgencyForm({ ...agencyForm, pocEmail: e.target.value, loginId: e.target.value })
                  }
                  className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
                <input
                  required
                  value={agencyForm.city}
                  onChange={(e) => setAgencyForm({ ...agencyForm, city: e.target.value })}
                  className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7]">
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Login ID</label>
                <input
                  required
                  value={agencyForm.loginId}
                  onChange={(e) => setAgencyForm({ ...agencyForm, loginId: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">Password</label>
                <input
                  required
                  value={agencyForm.loginPassword}
                  onChange={(e) => setAgencyForm({ ...agencyForm, loginPassword: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">
                  Credits Granted {agencyAssetGrants.length > 0 && "(Auto-summed)"}
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  readOnly={agencyAssetGrants.length > 0}
                  value={
                    agencyAssetGrants.length > 0
                      ? agencyAssetGrants.reduce((s, g) => s + Number(g.credits || 0), 0)
                      : agencyForm.totalCredits
                  }
                  onChange={(e) => setAgencyForm({ ...agencyForm, totalCredits: Number(e.target.value) })}
                  className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>

            {/* Agency Asset-Wise Credits Repeater */}
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#18181B]">
                  Asset-Wise Credit Allocation (Optional)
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
                    const used = new Set(agencyAssetGrants.map((g) => g.assetType));
                    const nextAsset = list.find((a) => !used.has(a)) ?? list[0];
                    setAgencyAssetGrants([...agencyAssetGrants, { assetType: nextAsset, credits: 100 }]);
                  }}
                >
                  <Plus className="w-3 h-3" /> Add Asset
                </Button>
              </div>
              {agencyAssetGrants.length === 0 ? (
                <p className="text-[11px] text-[#52525B]">
                  Leave empty to grant general credits, or click <strong>+ Add Asset</strong> to assign credits per asset type (e.g., 200 Auto + 50 Bus).
                </p>
              ) : (
                <div className="space-y-2">
                  {agencyAssetGrants.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={row.assetType}
                        onChange={(e) => {
                          const next = [...agencyAssetGrants];
                          next[idx].assetType = e.target.value;
                          setAgencyAssetGrants(next);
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
                        value={row.credits}
                        onChange={(e) => {
                          const next = [...agencyAssetGrants];
                          next[idx].credits = Number(e.target.value);
                          setAgencyAssetGrants(next);
                        }}
                        className="w-28 h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setAgencyAssetGrants(agencyAssetGrants.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
              <p className="text-xs font-semibold text-[#18181B]">Agency Delegation Permissions</p>
              <div className="flex flex-wrap gap-4 text-xs text-[#18181B]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agencyForm.canWorkWithBrands}
                    onChange={(e) => setAgencyForm({ ...agencyForm, canWorkWithBrands: e.target.checked })}
                    className="accent-[#FD3752]"
                  />
                  Work with Brands
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agencyForm.canSubAssignAgencies}
                    onChange={(e) => setAgencyForm({ ...agencyForm, canSubAssignAgencies: e.target.checked })}
                    className="accent-[#FD3752]"
                  />
                  Sub-assign to other Agencies
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agencyForm.canCreateFieldLinks}
                    onChange={(e) => setAgencyForm({ ...agencyForm, canCreateFieldLinks: e.target.checked })}
                    className="accent-[#FD3752]"
                  />
                  Create Supervisors / Executors
                </label>
              </div>
              <div className="pt-2 border-t border-[#E4E4E7] flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#52525B]">Portal Access Mode</span>
                <select
                  value={agencyForm.accessLevel}
                  onChange={(e) => setAgencyForm({ ...agencyForm, accessLevel: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md font-medium"
                >
                  <option value="EDIT">View & Edit</option>
                  <option value="VIEW_ONLY">View Only (Read-Only)</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? "Creating..." : "Onboard Agency"}
              </Button>
            </div>
          </form>
        ) : (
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
                <label className="block text-xs font-medium text-[#18181B] mb-1">
                  Total Credits {assetGrants.length > 0 && "(Auto-summed)"}
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  readOnly={assetGrants.length > 0}
                  value={
                    assetGrants.length > 0
                      ? assetGrants.reduce((s, g) => s + Number(g.credits || 0), 0)
                      : form.totalCredits
                  }
                  onChange={(e) => setForm({ ...form, totalCredits: Number(e.target.value) })}
                  className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>

            {/* Asset-Wise Credits Repeater */}
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#18181B]">
                  Asset-Wise Credit Allocation (Optional)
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
                    setAssetGrants([...assetGrants, { assetType: nextAsset, credits: 100 }]);
                  }}
                >
                  <Plus className="w-3 h-3" /> Add Asset
                </Button>
              </div>
              {assetGrants.length === 0 ? (
                <p className="text-[11px] text-[#52525B]">
                  Leave empty to grant general credits, or click <strong>+ Add Asset</strong> to assign credits per asset type (e.g., 200 Auto + 50 Bus).
                </p>
              ) : (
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
                        value={row.credits}
                        onChange={(e) => {
                          const next = [...assetGrants];
                          next[idx].credits = Number(e.target.value);
                          setAssetGrants(next);
                        }}
                        className="w-28 h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setAssetGrants(assetGrants.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
              <p className="text-xs font-semibold text-[#18181B]">Delegation Permissions</p>
              <div className="flex flex-wrap gap-4 text-xs text-[#18181B]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.canAssignAgencies}
                    onChange={(e) => setForm({ ...form, canAssignAgencies: e.target.checked })}
                    className="accent-[#FD3752]"
                  />
                  Assign Agencies
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.canCreateFieldLinks}
                    onChange={(e) => setForm({ ...form, canCreateFieldLinks: e.target.checked })}
                    className="accent-[#FD3752]"
                  />
                  Create Supervisors / Executors
                </label>
              </div>
              <div className="pt-2 border-t border-[#E4E4E7] flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#52525B]">Portal Access Mode</span>
                <select
                  value={form.accessLevel}
                  onChange={(e) => setForm({ ...form, accessLevel: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md font-medium"
                >
                  <option value="EDIT">View & Edit</option>
                  <option value="VIEW_ONLY">View Only (Read-Only)</option>
                </select>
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
                <div className={assetGrants.length > 0 ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-3"}>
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
                  {assetGrants.length === 0 && (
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
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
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

            {(form.grantCampaign || assetGrants.length > 0) && (
              <div className="p-3.5 rounded-lg border border-[#E4E4E7] bg-white space-y-2">
                <label className="block text-xs font-medium text-[#18181B]">
                  Assign Agency (Optional — NBH can assign now or let Brand assign later)
                </label>
                <select
                  value={form.agencyId}
                  onChange={(e) => setForm({ ...form, agencyId: e.target.value })}
                  className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
                >
                  <option value="">Unassigned (Let Brand assign later)</option>
                  <option value="__NEW__">+ Create New Agency inline...</option>
                  {agencies
                    .filter((a) => a.status === "ACTIVE")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.city})
                      </option>
                    ))}
                </select>
                {form.agencyId === "__NEW__" && (
                  <div className="mt-2 p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
                    <p className="text-[11px] font-semibold text-[#18181B]">
                      New Agency Details & Credentials (Created & Assigned Automatically)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        placeholder="Agency Name (e.g., MetroPulse)"
                        value={inlineAgency.name}
                        onChange={(e) => setInlineAgency({ ...inlineAgency, name: e.target.value })}
                        className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                      />
                      <input
                        required
                        placeholder="POC Name"
                        value={inlineAgency.pocName}
                        onChange={(e) => setInlineAgency({ ...inlineAgency, pocName: e.target.value })}
                        className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        required
                        placeholder="Phone"
                        value={inlineAgency.pocPhone}
                        onChange={(e) => setInlineAgency({ ...inlineAgency, pocPhone: e.target.value })}
                        className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                      />
                      <input
                        required
                        type="email"
                        placeholder="Email"
                        value={inlineAgency.pocEmail}
                        onChange={(e) =>
                          setInlineAgency({
                            ...inlineAgency,
                            pocEmail: e.target.value,
                            loginId: e.target.value,
                          })
                        }
                        className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                      />
                      <input
                        required
                        placeholder="City"
                        value={inlineAgency.city}
                        onChange={(e) => setInlineAgency({ ...inlineAgency, city: e.target.value })}
                        className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        placeholder="Agency Login ID"
                        value={inlineAgency.loginId}
                        onChange={(e) => setInlineAgency({ ...inlineAgency, loginId: e.target.value })}
                        className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                      />
                      <input
                        required
                        placeholder="Agency Password"
                        value={inlineAgency.loginPassword}
                        onChange={(e) => setInlineAgency({ ...inlineAgency, loginPassword: e.target.value })}
                        className="h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                      />
                    </div>
                  </div>
                )}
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
        )}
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

      {/* Share Agency Access (WhatsApp + Copy) Modal */}
      <Modal
        open={!!shareAgency}
        onClose={() => setShareAgency(null)}
        title={`Agency Portal Access — ${shareAgency?.name ?? ""}`}
        subtitle="Send these credentials to the Agency via WhatsApp so they can log in and manage campaigns."
      >
        {shareAgency && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2 text-xs font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-[#52525B]">Login ID:</span>
                <span className="font-semibold text-[#18181B]">
                  {shareAgency.loginId || shareAgency.pocEmail}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Password:</span>
                <span className="font-semibold text-[#18181B]">
                  {shareAgency.loginPassword || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Credits Granted:</span>
                <span className="font-semibold text-[#15803D]">{shareAgency.totalCredits}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 justify-end">
              <Button variant="outline" onClick={() => copyAgencyCredentials(shareAgency)}>
                {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied!" : "Copy Details"}</span>
              </Button>
              <a href={agencyWhatsappUrl(shareAgency)} target="_blank" rel="noreferrer">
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
        subtitle="Modify brand details, credentials, permissions, or grant additional asset-wise credits."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Name</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Contact Name</label>
              <input
                required
                value={editForm.contactName}
                onChange={(e) => setEditForm({ ...editForm, contactName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Phone (WhatsApp)</label>
              <input
                required
                value={editForm.contactPhone}
                onChange={(e) => setEditForm({ ...editForm, contactPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Contact Email</label>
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

          <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7]">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Login ID</label>
              <input
                required
                value={editForm.loginId}
                onChange={(e) => setEditForm({ ...editForm, loginId: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Brand Password</label>
              <input
                required
                value={editForm.loginPassword}
                onChange={(e) => setEditForm({ ...editForm, loginPassword: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Plan Expiry</label>
              <input
                type="date"
                value={editForm.planExpiresAt}
                onChange={(e) => setEditForm({ ...editForm, planExpiresAt: e.target.value })}
                className="w-full h-9 px-2.5 text-sm bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          {/* Existing & New Asset-Wise Credit Allocation */}
          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#18181B]">
                Asset-Wise Credits ({editBrand?.campaigns.length ?? 0} existing)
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
                  const used = new Set(editAssetGrants.map((g) => g.assetType));
                  const nextAsset = list.find((a) => !used.has(a)) ?? list[0];
                  setEditAssetGrants([...editAssetGrants, { assetType: nextAsset, credits: 100 }]);
                }}
              >
                <Plus className="w-3 h-3" /> Add Asset
              </Button>
            </div>
            {(editBrand?.campaigns.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {editBrand?.campaigns.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#E4E4E7] text-[11px] text-[#18181B]"
                  >
                    {c.assetType}: <strong className="font-mono-tabular">{c.totalTarget}</strong>
                  </span>
                ))}
              </div>
            )}
            {editAssetGrants.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={row.assetType}
                  onChange={(e) => {
                    const next = [...editAssetGrants];
                    next[idx].assetType = e.target.value;
                    setEditAssetGrants(next);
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
                  value={row.credits}
                  onChange={(e) => {
                    const next = [...editAssetGrants];
                    next[idx].credits = Number(e.target.value);
                    setEditAssetGrants(next);
                  }}
                  className="w-28 h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditAssetGrants(editAssetGrants.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                </Button>
              </div>
            ))}
          </div>

          {editAssetGrants.length > 0 && (
            <div className="p-3 rounded-lg border border-[#E4E4E7] bg-white space-y-2">
              <label className="block text-xs font-medium text-[#18181B]">
                Assign New Asset Tasks to Agency (Optional)
              </label>
              <select
                value={editForm.agencyId}
                onChange={(e) => setEditForm({ ...editForm, agencyId: e.target.value })}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
              >
                <option value="">Unassigned (Let Brand assign later)</option>
                <option value="__NEW__">+ Create New Agency inline...</option>
                {agencies
                  .filter((a) => a.status === "ACTIVE")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.city})
                    </option>
                  ))}
              </select>
              {editForm.agencyId === "__NEW__" && (
                <div className="mt-2 p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Agency Name"
                      value={editInlineAgency.name}
                      onChange={(e) => setEditInlineAgency({ ...editInlineAgency, name: e.target.value })}
                      className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                    />
                    <input
                      required
                      placeholder="POC Name"
                      value={editInlineAgency.pocName}
                      onChange={(e) => setEditInlineAgency({ ...editInlineAgency, pocName: e.target.value })}
                      className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      required
                      placeholder="Phone"
                      value={editInlineAgency.pocPhone}
                      onChange={(e) => setEditInlineAgency({ ...editInlineAgency, pocPhone: e.target.value })}
                      className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                    />
                    <input
                      required
                      type="email"
                      placeholder="Email"
                      value={editInlineAgency.pocEmail}
                      onChange={(e) =>
                        setEditInlineAgency({
                          ...editInlineAgency,
                          pocEmail: e.target.value,
                          loginId: e.target.value,
                        })
                      }
                      className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                    />
                    <input
                      required
                      placeholder="City"
                      value={editInlineAgency.city}
                      onChange={(e) => setEditInlineAgency({ ...editInlineAgency, city: e.target.value })}
                      className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Agency Login ID"
                      value={editInlineAgency.loginId}
                      onChange={(e) => setEditInlineAgency({ ...editInlineAgency, loginId: e.target.value })}
                      className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                    />
                    <input
                      required
                      placeholder="Agency Password"
                      value={editInlineAgency.loginPassword}
                      onChange={(e) => setEditInlineAgency({ ...editInlineAgency, loginPassword: e.target.value })}
                      className="h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
            <p className="text-xs font-semibold text-[#18181B]">Delegation Permissions</p>
            <div className="flex flex-wrap gap-4 text-xs text-[#18181B]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.canAssignAgencies}
                  onChange={(e) => setEditForm({ ...editForm, canAssignAgencies: e.target.checked })}
                  className="accent-[#FD3752]"
                />
                Assign Agencies
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.canCreateFieldLinks}
                  onChange={(e) => setEditForm({ ...editForm, canCreateFieldLinks: e.target.checked })}
                  className="accent-[#FD3752]"
                />
                Create Supervisors / Executors
              </label>
            </div>
            <div className="pt-2 border-t border-[#E4E4E7] flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#52525B]">Portal Access Mode</span>
              <select
                value={editForm.accessLevel}
                onChange={(e) => setEditForm({ ...editForm, accessLevel: e.target.value })}
                className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md font-medium"
              >
                <option value="EDIT">View & Edit</option>
                <option value="VIEW_ONLY">View Only (Read-Only)</option>
              </select>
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

      {/* Edit Agency Modal */}
      <Modal
        open={!!editAgency}
        onClose={() => setEditAgency(null)}
        title={`Edit Agency — ${editAgency?.name ?? ""}`}
        subtitle="Modify agency details, credentials, permissions, or grant additional asset-wise credits."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleEditAgency} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Name</label>
              <input
                required
                value={editAgencyForm.name}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, name: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">POC Name</label>
              <input
                required
                value={editAgencyForm.pocName}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, pocName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Phone</label>
              <input
                required
                value={editAgencyForm.pocPhone}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, pocPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Email</label>
              <input
                required
                type="email"
                value={editAgencyForm.pocEmail}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, pocEmail: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editAgencyForm.city}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7]">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Login ID</label>
              <input
                required
                value={editAgencyForm.loginId}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, loginId: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Password</label>
              <input
                required
                value={editAgencyForm.loginPassword}
                onChange={(e) => setEditAgencyForm({ ...editAgencyForm, loginPassword: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Credits Granted</label>
              <input
                readOnly
                value={
                  (editAgency?.totalCredits ?? 0) +
                  editAgencyGrants.reduce((s, g) => s + Number(g.credits || 0), 0)
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#18181B]">
                Asset-Wise Credits ({editAgency?.tasks.length ?? 0} assigned)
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
                  const used = new Set(editAgencyGrants.map((g) => g.assetType));
                  const nextAsset = list.find((a) => !used.has(a)) ?? list[0];
                  setEditAgencyGrants([...editAgencyGrants, { assetType: nextAsset, credits: 100 }]);
                }}
              >
                <Plus className="w-3 h-3" /> Add Asset
              </Button>
            </div>
            {(editAgency?.tasks.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {editAgency?.tasks.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#E4E4E7] text-[11px] text-[#18181B]"
                  >
                    {t.assetType}: <strong className="font-mono-tabular">{t.allocatedUnits}</strong>
                  </span>
                ))}
              </div>
            )}
            {editAgencyGrants.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={row.assetType}
                  onChange={(e) => {
                    const next = [...editAgencyGrants];
                    next[idx].assetType = e.target.value;
                    setEditAgencyGrants(next);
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
                  value={row.credits}
                  onChange={(e) => {
                    const next = [...editAgencyGrants];
                    next[idx].credits = Number(e.target.value);
                    setEditAgencyGrants(next);
                  }}
                  className="w-28 h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditAgencyGrants(editAgencyGrants.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                </Button>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
            <p className="text-xs font-semibold text-[#18181B]">Agency Delegation Permissions</p>
            <div className="flex flex-wrap gap-4 text-xs text-[#18181B]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAgencyForm.canWorkWithBrands}
                  onChange={(e) =>
                    setEditAgencyForm({ ...editAgencyForm, canWorkWithBrands: e.target.checked })
                  }
                  className="accent-[#FD3752]"
                />
                Work with Brands
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAgencyForm.canSubAssignAgencies}
                  onChange={(e) =>
                    setEditAgencyForm({ ...editAgencyForm, canSubAssignAgencies: e.target.checked })
                  }
                  className="accent-[#FD3752]"
                />
                Sub-assign to other Agencies
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAgencyForm.canCreateFieldLinks}
                  onChange={(e) =>
                    setEditAgencyForm({ ...editAgencyForm, canCreateFieldLinks: e.target.checked })
                  }
                  className="accent-[#FD3752]"
                />
                Create Supervisors / Executors
              </label>
            </div>
            <div className="pt-2 border-t border-[#E4E4E7] flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#52525B]">Portal Access Mode</span>
              <select
                value={editAgencyForm.accessLevel}
                onChange={(e) =>
                  setEditAgencyForm({ ...editAgencyForm, accessLevel: e.target.value })
                }
                className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md font-medium"
              >
                <option value="EDIT">View & Edit</option>
                <option value="VIEW_ONLY">View Only (Read-Only)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditAgency(null)}>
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
                className={`font-mono-tabular font-semibold ${item.delta > 0 ? "text-[#15803D]" : "text-[#B91C1C]"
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
