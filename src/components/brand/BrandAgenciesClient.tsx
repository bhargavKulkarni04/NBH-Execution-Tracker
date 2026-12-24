"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2, Pencil, Trash2, Copy, Check } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";

interface CampaignOption {
  id: string;
  name: string;
  assetType: string;
  totalTarget: number;
  remainingToAssign: number;
}

interface ExistingAgency {
  id: string;
  name: string;
  pocName: string;
  pocPhone: string;
  pocEmail: string;
  city: string;
}

interface AssignmentRow {
  id: string;
  campaignId: string;
  campaignName: string;
  assetType: string;
  agencyId: string;
  agencyName: string;
  pocName: string;
  pocPhone: string;
  pocEmail: string;
  loginPassword: string;
  city: string;
  allocatedUnits: number;
  status: string;
}

export function BrandAgenciesClient({
  brandName,
  campaigns,
  existingAgencies = [],
  assignments,
}: {
  brandName: string;
  campaigns: CampaignOption[];
  existingAgencies?: ExistingAgency[];
  assignments: AssignmentRow[];
}) {
  const router = useRouter();
  const isViewOnly = useReadOnly();
  const [open, setOpen] = useState(false);
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>(
    existingAgencies.length > 0 ? existingAgencies[0].id : "__NEW__"
  );
  const [selectedGrants, setSelectedGrants] = useState<Record<string, number>>({});
  const [newForm, setNewForm] = useState({
    agencyName: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    loginPassword: Math.random().toString(36).slice(-8),
    city: "Bengaluru",
  });
  const [editItem, setEditItem] = useState<AssignmentRow | null>(null);
  const [editForm, setEditForm] = useState({
    campaignId: "",
    agencyName: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    loginPassword: "",
    city: "",
    allocatedUnits: 100,
  });
  const [shareCreds, setShareCreds] = useState<{
    name: string;
    pocName: string;
    pocPhone: string;
    loginId: string;
    loginPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const availableCampaigns = campaigns.filter((c) => c.remainingToAssign > 0);
  const totalSelectedUnits = Object.values(selectedGrants).reduce((s, u) => s + Number(u || 0), 0);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    const taskGrants = Object.entries(selectedGrants)
      .filter(([, u]) => Number(u) > 0)
      .map(([campaignId, units]) => ({ campaignId, units: Number(units) }));

    if (taskGrants.length === 0) {
      setError("Select at least one asset campaign and enter units to assign.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const payload =
        selectedAgencyId !== "__NEW__"
          ? { agencyId: selectedAgencyId, taskGrants }
          : { ...newForm, taskGrants };

      const res = await fetch("/api/brand/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Failed to assign agency");
      }
      setOpen(false);
      setSelectedGrants({});
      setNewForm({
        agencyName: "",
        pocName: "",
        pocPhone: "",
        pocEmail: "",
        loginPassword: Math.random().toString(36).slice(-8),
        city: "Bengaluru",
      });
      if (data.isNewAgency && data.agency) {
        setShareCreds(data.agency);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to assign agency");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/brand/agencies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editItem.id,
          ...editForm,
          allocatedUnits: Number(editForm.allocatedUnits),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Failed to update allocation");
      }
      setEditItem(null);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update allocation");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/brand/agencies?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  };

  const whatsappUrl = (a: AssignmentRow) => {
    const phone = a.pocPhone.replace(/[^0-9]/g, "");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const text = encodeURIComponent(
      `Hi ${a.pocName} (${a.agencyName}), ${brandName} has assigned you ${a.allocatedUnits} units of "${a.campaignName}" (${a.assetType}) on NoBrokerHood OOH.\n\nLog in to Agency Portal (${origin}/agency-login) to create Supervisor & Executor links.`
    );
    return `https://wa.me/${phone}?text=${text}`;
  };

  const copyShareCreds = () => {
    if (!shareCreds) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    navigator.clipboard.writeText(
      `${brandName} assigned you OOH execution on NoBrokerHood.\nAgency Portal: ${origin}/agency-login\nLogin ID: ${shareCreds.loginId}\nPassword: ${shareCreds.loginPassword}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Agencies & Forward</h1>
          <p className="text-sm text-[#52525B]">
            Assign your OOH asset campaigns to Agencies and forward execution details via WhatsApp.
          </p>
        </div>
        {!isViewOnly && (
          <Button
            variant="primary"
            size="md"
            disabled={availableCampaigns.length === 0}
            onClick={() => {
              setError("");
              setSelectedAgencyId(existingAgencies.length > 0 ? existingAgencies[0].id : "__NEW__");
              setOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Assign Agency</span>
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Agency & POC</th>
                <th className="py-2.5 px-3">Campaign & Asset</th>
                <th className="py-2.5 px-3">Units</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#52525B]">
                    No agencies assigned yet. Click Assign Agency to forward units from your campaign.
                  </td>
                </tr>
              ) : (
                assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#18181B]">{a.agencyName}</p>
                      <p className="text-[11px] text-[#52525B]">
                        {a.pocName} · {a.pocPhone} · {a.city}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#18181B]">{a.campaignName}</p>
                      <p className="text-[11px] text-[#52525B]">{a.assetType}</p>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular font-semibold">
                      {a.allocatedUnits}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={whatsappUrl(a)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E4E4E7] bg-white hover:bg-[#FAFAFA] text-xs font-medium text-[#18181B]"
                        >
                          <Share2 className="w-3 h-3 text-[#15803D]" /> Forward
                        </a>
                        {!isViewOnly && (
                          <>
                            <button
                              type="button"
                              title="Edit Agency & Units"
                              onClick={() => {
                                setError("");
                                setEditItem(a);
                                setEditForm({
                                  campaignId: a.campaignId,
                                  agencyName: a.agencyName,
                                  pocName: a.pocName,
                                  pocPhone: a.pocPhone,
                                  pocEmail: a.pocEmail,
                                  loginPassword: a.loginPassword,
                                  city: a.city,
                                  allocatedUnits: a.allocatedUnits,
                                });
                              }}
                              className="p-1.5 rounded-md border border-[#E4E4E7] bg-white hover:bg-[#FAFAFA] text-[#52525B] hover:text-[#18181B] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Remove Assignment"
                              onClick={() => handleDelete(a.id)}
                              className="p-1.5 rounded-md border border-[#E4E4E7] bg-white hover:bg-[#FEE2E2] text-[#52525B] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Assign Agency Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Assign Assets to Agency"
        subtitle="Select an existing Agency or create a new one, then allocate units per asset."
      >
        <form onSubmit={handleAssign} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Agency</label>
            <select
              value={selectedAgencyId}
              onChange={(e) => setSelectedAgencyId(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
            >
              {existingAgencies.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.pocPhone} · {ag.city})
                </option>
              ))}
              <option value="__NEW__">+ Create New Agency</option>
            </select>
          </div>

          {selectedAgencyId === "__NEW__" && (
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
              <input
                required
                placeholder="Agency Name (e.g. MetroPulse Media)"
                value={newForm.agencyName}
                onChange={(e) => setNewForm({ ...newForm, agencyName: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  placeholder="POC Name"
                  value={newForm.pocName}
                  onChange={(e) => setNewForm({ ...newForm, pocName: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="POC Phone (WhatsApp)"
                  value={newForm.pocPhone}
                  onChange={(e) => setNewForm({ ...newForm, pocPhone: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  required
                  type="email"
                  placeholder="Email (Login ID)"
                  value={newForm.pocEmail}
                  onChange={(e) => setNewForm({ ...newForm, pocEmail: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="Password"
                  value={newForm.loginPassword}
                  onChange={(e) => setNewForm({ ...newForm, loginPassword: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="City"
                  value={newForm.city}
                  onChange={(e) => setNewForm({ ...newForm, city: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>
          )}

          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#18181B]">
                Allocate Asset Campaigns
              </p>
              <span className="text-[11px] font-mono-tabular font-semibold text-[#FD3752]">
                {totalSelectedUnits} units selected
              </span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {availableCampaigns.map((c) => {
                const isChecked = selectedGrants[c.id] !== undefined;
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 text-xs p-2 rounded bg-white border border-[#E4E4E7]"
                  >
                    <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          setSelectedGrants((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) next[c.id] = c.remainingToAssign;
                            else delete next[c.id];
                            return next;
                          });
                        }}
                        className="accent-[#FD3752]"
                      />
                      <span className="font-medium text-[#18181B] truncate">
                        {c.assetType}
                      </span>
                      <span className="text-[#71717A] truncate">({c.name})</span>
                    </label>
                    {isChecked ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={c.remainingToAssign}
                          value={selectedGrants[c.id]}
                          onChange={(e) => {
                            const val = Math.max(
                              1,
                              Math.min(c.remainingToAssign, Number(e.target.value) || 1)
                            );
                            setSelectedGrants((prev) => ({ ...prev, [c.id]: val }));
                          }}
                          className="w-16 h-7 px-2 text-xs font-mono-tabular border border-[#E4E4E7] rounded bg-white"
                        />
                        <span className="text-[11px] text-[#71717A] font-mono-tabular">
                          / {c.remainingToAssign}
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono-tabular font-semibold text-[#18181B] shrink-0">
                        {c.remainingToAssign} left
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Assigning..." : "Assign Agency"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Assignment Modal */}
      <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency credentials, assigned campaign, or add/deduct allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Name</label>
            <input
              required
              value={editForm.agencyName}
              onChange={(e) => setEditForm({ ...editForm, agencyName: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">POC Name</label>
              <input
                required
                value={editForm.pocName}
                onChange={(e) => setEditForm({ ...editForm, pocName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">POC Phone</label>
              <input
                required
                value={editForm.pocPhone}
                onChange={(e) => setEditForm({ ...editForm, pocPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Email (Login ID)
              </label>
              <input
                required
                type="email"
                value={editForm.pocEmail}
                onChange={(e) => setEditForm({ ...editForm, pocEmail: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Password</label>
              <input
                required
                value={editForm.loginPassword}
                onChange={(e) => setEditForm({ ...editForm, loginPassword: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2.5">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Assigned Campaign
              </label>
              <select
                value={editForm.campaignId}
                onChange={(e) => setEditForm({ ...editForm, campaignId: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md"
              >
                {campaigns.map((c) => {
                  const maxForCamp =
                    c.id === editItem?.campaignId
                      ? c.remainingToAssign + editItem.allocatedUnits
                      : c.remainingToAssign;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.assetType} — {c.name} (max {maxForCamp} units)
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#18181B]">
                  Allocated Units (Add / Deduct)
                </label>
                {(() => {
                  const selCamp = campaigns.find((c) => c.id === editForm.campaignId);
                  const maxUnits = selCamp
                    ? selCamp.id === editItem?.campaignId
                      ? selCamp.remainingToAssign + (editItem?.allocatedUnits ?? 0)
                      : selCamp.remainingToAssign
                    : editForm.allocatedUnits;
                  return (
                    <span className="text-[11px] font-mono-tabular text-[#52525B]">
                      Max available: {maxUnits}
                    </span>
                  );
                })()}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditForm((f) => ({
                      ...f,
                      allocatedUnits: Math.max(1, Number(f.allocatedUnits) - 10),
                    }))
                  }
                  className="h-9 px-2.5 text-xs font-mono-tabular font-semibold border border-[#E4E4E7] rounded-md bg-white hover:bg-[#FAFAFA] cursor-pointer"
                >
                  -10
                </button>
                <input
                  type="number"
                  min={1}
                  required
                  value={editForm.allocatedUnits}
                  onChange={(e) =>
                    setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                  }
                  className="flex-1 h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md bg-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditForm((f) => ({
                      ...f,
                      allocatedUnits: Number(f.allocatedUnits) + 10,
                    }))
                  }
                  className="h-9 px-2.5 text-xs font-mono-tabular font-semibold border border-[#E4E4E7] rounded-md bg-white hover:bg-[#FAFAFA] cursor-pointer"
                >
                  +10
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditItem(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Share New Agency Credentials Modal */}
      <Modal
        open={!!shareCreds}
        onClose={() => setShareCreds(null)}
        title={`Agency Portal Ready — ${shareCreds?.name ?? ""}`}
        subtitle="Share these login credentials so the Agency can create Supervisor & Executor links."
      >
        {shareCreds && (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] text-xs space-y-1.5 font-mono-tabular">
              <p>
                <span className="text-[#71717A]">Portal:</span>{" "}
                {typeof window !== "undefined" ? window.location.origin : ""}/agency-login
              </p>
              <p>
                <span className="text-[#71717A]">Login ID:</span> {shareCreds.loginId}
              </p>
              <p>
                <span className="text-[#71717A]">Password:</span> {shareCreds.loginPassword}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={copyShareCreds}>
                {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy Credentials"}
              </Button>
              <Button variant="primary" onClick={() => setShareCreds(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
