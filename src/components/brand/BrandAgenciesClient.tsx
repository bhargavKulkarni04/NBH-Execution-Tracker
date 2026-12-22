"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2, Pencil, Trash2 } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";

interface CampaignOption {
  id: string;
  name: string;
  assetType: string;
  totalTarget: number;
  remainingToAssign: number;
}

interface AssignmentRow {
  id: string;
  campaignName: string;
  assetType: string;
  agencyName: string;
  pocName: string;
  pocPhone: string;
  city: string;
  allocatedUnits: number;
  status: string;
}

export function BrandAgenciesClient({
  brandName,
  campaigns,
  assignments,
}: {
  brandName: string;
  campaigns: CampaignOption[];
  assignments: AssignmentRow[];
}) {
  const router = useRouter();
  const isViewOnly = useReadOnly();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<AssignmentRow | null>(null);
  const [editForm, setEditForm] = useState({
    agencyName: "",
    pocName: "",
    pocPhone: "",
    city: "",
    allocatedUnits: 100,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    campaignId: campaigns[0]?.id ?? "",
    agencyName: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "Bengaluru",
    allocatedUnits: campaigns[0]?.remainingToAssign ?? 100,
  });

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/brand/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          allocatedUnits: Number(form.allocatedUnits),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign agency");
      setOpen(false);
      setForm({
        campaignId: campaigns[0]?.id ?? "",
        agencyName: "",
        pocName: "",
        pocPhone: "",
        pocEmail: "",
        city: "Bengaluru",
        allocatedUnits: 100,
      });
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
      if (res.ok) {
        setEditItem(null);
        router.refresh();
      }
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
    const text = encodeURIComponent(
      `Hi ${a.pocName} (${a.agencyName}), ${brandName} has assigned you ${a.allocatedUnits} units of "${a.campaignName}" (${a.assetType}) on NoBrokerHood OOH.\n\nPlease log in to the Agency Portal to create Supervisor & Executor links.`
    );
    return `https://wa.me/${phone}?text=${text}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Agencies & Forward</h1>
          <p className="text-sm text-[#52525B]">
            Assign your OOH campaigns to Agencies and forward execution details via WhatsApp.
          </p>
          <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
        {!isViewOnly && (
          <Button
            variant="primary"
            size="md"
            disabled={campaigns.length === 0}
            onClick={() => setOpen(true)}
          >
            <Plus className="w-4 h-4" />
            <span>Assign Agency</span>
          </Button>
        )}
        <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Agency & POC</th>
                <th className="py-2.5 px-3">Campaign</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3">Units Assigned</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Forward</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#52525B]">
                    No agencies assigned yet. Click <strong>Assign Agency</strong> to forward your campaign.
                  </td>
                </tr>
              ) : (
                assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#18181B]">{a.agencyName}</p>
                      <p className="text-[11px] text-[#52525B]">
                        {a.pocName} · {a.pocPhone}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#18181B]">{a.campaignName}</p>
                      <p className="text-[11px] text-[#52525B]">{a.assetType}</p>
                    </td>
                    <td className="py-3 px-3 text-[#52525B]">{a.city}</td>
                    <td className="py-3 px-3 font-mono-tabular font-semibold text-[#18181B]">
                      {a.allocatedUnits.toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a href={whatsappUrl(a)} target="_blank" rel="noreferrer">
                          <Button variant="outline" size="sm">
                            <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                            <span>WhatsApp</span>
                          </Button>
                        </a>
                        {!isViewOnly && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditItem(a);
                                setEditForm({
                                  agencyName: a.agencyName,
                                  pocName: a.pocName,
                                  pocPhone: a.pocPhone,
                                  city: a.city,
                                  allocatedUnits: a.allocatedUnits,
                                });
                              }}
                              title="Edit Units"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(a.id)}
                              title="Remove Agency"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Assign Campaign to Agency"
        subtitle="Enter the Agency details and how many units they will execute."
      >
        <form onSubmit={handleAssign} className="space-y-3.5">
          {error && (
            <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>
          )}
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Campaign</label>
            <select
              value={form.campaignId}
              onChange={(e) => setForm({ ...form, campaignId: e.target.value })}
              className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.remainingToAssign} left to assign)
                </option>
              ))}
            </select>
            <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Name</label>
            <input
              required
              placeholder="e.g., MetroPulse Outdoor Media"
              value={form.agencyName}
              onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
            <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">POC Name</label>
              <input
                required
                value={form.pocName}
                onChange={(e) => setForm({ ...form, pocName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
              <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">POC Phone (WhatsApp)</label>
              <input
                required
                value={form.pocPhone}
                onChange={(e) => setForm({ ...form, pocPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
              <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
            <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
              <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Units to Assign</label>
              <input
                required
                type="number"
                min={1}
                value={form.allocatedUnits}
                onChange={(e) => setForm({ ...form, allocatedUnits: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
              <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
            <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Assigning..." : "Assign Agency"}
            </Button>
            <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
        </form>
      </Modal>
      <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title={`Edit Agency — ${editItem?.agencyName ?? ""}`}
        subtitle="Update Agency details or allocated units."
      >
        <form onSubmit={handleEdit} className="space-y-3.5">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Allocated Units</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.allocatedUnits}
                onChange={(e) =>
                  setEditForm({ ...editForm, allocatedUnits: Number(e.target.value) })
                }
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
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
    </div>
  );
}
