"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2 } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";

interface BrandRow {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  loginId: string;
  loginPassword: string;
  assignedAssets?: string[];
  status: string;
}

interface AllottedTask {
  campaignId: string;
  name: string;
  assetType: string;
  allocatedUnits: number;
  assignedBrandId: string | null;
}

export function AgencyBrandsClient({
  agencyName,
  allottedTasks = [],
  brands,
}: {
  agencyName: string;
  allottedTasks?: AllottedTask[];
  brands: BrandRow[];
}) {
  const router = useRouter();
  const isViewOnly = useReadOnly();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [selectedGrants, setSelectedGrants] = useState<Record<string, number>>({});
  const [form, setForm] = useState({
    name: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    loginPassword: Math.random().toString(36).slice(-8),
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const taskGrants = Object.entries(selectedGrants).map(([campaignId, units]) => ({
        campaignId,
        units: Number(units),
      }));
      const res = await fetch("/api/agency/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, taskGrants }),
      });
      const data = await res.json();
      if (res.ok) {
        setOpen(false);
        setSelectedGrants({});
        setForm({
          name: "",
          contactName: "",
          contactEmail: "",
          contactPhone: "",
          loginPassword: Math.random().toString(36).slice(-8),
        });
        router.refresh();
      } else {
        setError(typeof data.error === "string" ? data.error : "Please check all fields (valid email, 6+ digit phone, 4+ char password).");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Client Brands</h1>
          <p className="text-sm text-[#52525B]">
            Onboard view-only Client Brands under {agencyName} so they can watch live proof photos.
          </p>
        </div>
        {!isViewOnly && (
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" /> Add Client Brand
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Brand & Contact</th>
                <th className="py-2.5 px-3">Assigned Assets</th>
                <th className="py-2.5 px-3">Login ID</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Share Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {brands.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#52525B]">
                    No client brands added yet.
                  </td>
                </tr>
              ) : (
                brands.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#18181B]">{b.name}</p>
                      <p className="text-[11px] text-[#52525B]">
                        {b.contactName} · {b.contactPhone}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      {b.assignedAssets && b.assignedAssets.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {b.assignedAssets.map((a, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E4E4E7] text-[11px] font-mono-tabular text-[#18181B]"
                            >
                              {a}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[#71717A]">None assigned</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#52525B]">{b.loginId}</td>
                    <td className="py-3 px-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <a
                        href={`https://wa.me/${b.contactPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${b.contactName}, view your ${b.name} OOH campaign proofs at ${window.location.origin}/brand-login\nLogin ID: ${b.loginId}\nPassword: ${b.loginPassword}`)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button variant="outline" size="sm">
                          <Share2 className="w-3.5 h-3.5 text-[#FD3752]" /> WhatsApp
                        </Button>
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add View-Only Client Brand"
        subtitle="Creates a Brand login so your client can view their campaign proofs."
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}
          <input
            required
            placeholder="Brand Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Contact Name"
              value={form.contactName}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
            <input
              required
              placeholder="Phone (WhatsApp)"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="email"
              placeholder="Contact Email (Login ID)"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
            <input
              required
              placeholder="Password"
              value={form.loginPassword}
              onChange={(e) => setForm({ ...form, loginPassword: e.target.value })}
              className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
            />
          </div>

          {allottedTasks.length > 0 && (
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#18181B]">
                  Assign Allotted Asset Tasks
                </p>
                <span className="text-[11px] font-mono-tabular font-semibold text-[#FD3752]">
                  {Object.values(selectedGrants).reduce((s, u) => s + Number(u || 0), 0)} credits
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {allottedTasks.map((t) => {
                  const checked = selectedGrants[t.campaignId] !== undefined;
                  return (
                    <div
                      key={t.campaignId}
                      className="flex items-center justify-between gap-2 p-2 rounded bg-white border border-[#E4E4E7] text-xs"
                    >
                      <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = { ...selectedGrants };
                            if (e.target.checked) {
                              next[t.campaignId] = t.allocatedUnits;
                            } else {
                              delete next[t.campaignId];
                            }
                            setSelectedGrants(next);
                          }}
                          className="accent-[#FD3752]"
                        />
                        <span className="font-medium text-[#18181B] truncate">{t.assetType}</span>
                        <span className="text-[11px] text-[#52525B] truncate">({t.name})</span>
                      </label>
                      {checked ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min={1}
                            max={t.allocatedUnits}
                            value={selectedGrants[t.campaignId]}
                            onChange={(e) =>
                              setSelectedGrants({
                                ...selectedGrants,
                                [t.campaignId]: Math.min(
                                  t.allocatedUnits,
                                  Math.max(1, Number(e.target.value))
                                ),
                              })
                            }
                            className="w-20 h-7 px-2 text-xs font-mono-tabular border border-[#E4E4E7] rounded"
                          />
                          <span className="text-[11px] font-mono-tabular text-[#52525B]">
                            / {t.allocatedUnits}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono-tabular font-semibold text-[#18181B] shrink-0">
                          {t.allocatedUnits} units
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Adding..." : "Add Client Brand"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
