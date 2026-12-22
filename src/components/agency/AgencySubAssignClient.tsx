"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { GitFork, Plus, Share2, Copy, Check } from "lucide-react";
import { Button, Card, Modal } from "@/components/ui/primitives";

interface AllocationItem {
  id: string;
  campaignId: string;
  campaignName: string;
  brandName: string;
  assetType: string;
  allocatedUnits: number;
  otherAgencies: {
    id: string;
    agencyName: string;
    city: string;
    pocPhone: string;
    units: number;
  }[];
}

export function AgencySubAssignClient({
  isViewOnly,
  allocations,
  existingAgencies,
}: {
  isViewOnly: boolean;
  allocations: AllocationItem[];
  existingAgencies: { id: string; name: string; city: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [allocationId, setAllocationId] = useState(allocations[0]?.id ?? "");
  const [units, setUnits] = useState(50);
  const [subAgencyId, setSubAgencyId] = useState("");
  const [newSub, setNewSub] = useState({
    name: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "Bengaluru",
    loginId: "",
    loginPassword: Math.random().toString(36).slice(-8),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdInfo, setCreatedInfo] = useState<{
    name: string;
    pocName: string;
    pocPhone: string;
    loginId: string;
    loginPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedAlloc = allocations.find((a) => a.id === allocationId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/agency/sub-assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allocationId,
          units: Number(units),
          subAgencyId: subAgencyId === "__NEW__" ? undefined : subAgencyId || undefined,
          newSubAgency: subAgencyId === "__NEW__" ? newSub : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to forward units");
      setOpen(false);
      if (subAgencyId === "__NEW__" && data.subAgency) {
        setCreatedInfo(data.subAgency);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to forward units");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Sub-Assign Agencies</h1>
          <p className="text-sm text-[#52525B]">
            Forward units from your assigned campaigns to partner sub-agencies.
          </p>
        </div>
        {!isViewOnly && allocations.some((a) => a.allocatedUnits > 0) && (
          <Button variant="primary" size="md" onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Forward to Sub-Agency</span>
          </Button>
        )}
      </div>

      {allocations.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#52525B]">
          No campaigns assigned to you yet.
        </Card>
      ) : (
        <div className="space-y-4">
          {allocations.map((a) => (
            <Card key={a.id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#18181B]">{a.campaignName}</h2>
                  <p className="text-xs text-[#52525B]">
                    {a.brandName} · {a.assetType} ·{" "}
                    <strong className="font-mono-tabular text-[#18181B]">
                      {a.allocatedUnits} units
                    </strong>{" "}
                    remaining with you
                  </p>
                </div>
                {!isViewOnly && a.allocatedUnits > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAllocationId(a.id);
                      setUnits(Math.min(50, a.allocatedUnits));
                      setOpen(true);
                    }}
                  >
                    <GitFork className="w-3.5 h-3.5 text-[#FD3752]" />
                    <span>Forward Units</span>
                  </Button>
                )}
              </div>

              {a.otherAgencies.length > 0 && (
                <div className="pt-2 border-t border-[#E4E4E7]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52525B] mb-2">
                    Partner / Sub-Agencies on this Campaign
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {a.otherAgencies.map((o) => (
                      <div
                        key={o.id}
                        className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E4E4E7] flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-medium text-[#18181B]">{o.agencyName}</p>
                          <p className="text-[11px] text-[#52525B]">{o.city}</p>
                        </div>
                        <span className="font-mono-tabular font-semibold text-[#FD3752]">
                          {o.units} units
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Forward Units to Sub-Agency"
        subtitle="Transfers units from your allocation to a partner agency."
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Campaign</label>
            <select
              value={allocationId}
              onChange={(e) => setAllocationId(e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
            >
              {allocations
                .filter((a) => a.allocatedUnits > 0)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.campaignName} ({a.allocatedUnits} units available)
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Sub-Agency</label>
              <select
                required
                value={subAgencyId}
                onChange={(e) => setSubAgencyId(e.target.value)}
                className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
              >
                <option value="">Select agency...</option>
                <option value="__NEW__">+ Create Sub-Agency inline...</option>
                {existingAgencies.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Units to Forward (Max {selectedAlloc?.allocatedUnits ?? 0})
              </label>
              <input
                required
                type="number"
                min={1}
                max={selectedAlloc?.allocatedUnits ?? 1}
                value={units}
                onChange={(e) => setUnits(Number(e.target.value))}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          {subAgencyId === "__NEW__" && (
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Sub-Agency Name"
                  value={newSub.name}
                  onChange={(e) => setNewSub({ ...newSub, name: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="POC Name"
                  value={newSub.pocName}
                  onChange={(e) => setNewSub({ ...newSub, pocName: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="Phone"
                  value={newSub.pocPhone}
                  onChange={(e) => setNewSub({ ...newSub, pocPhone: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={newSub.pocEmail}
                  onChange={(e) =>
                    setNewSub({ ...newSub, pocEmail: e.target.value, loginId: e.target.value })
                  }
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="City"
                  value={newSub.city}
                  onChange={(e) => setNewSub({ ...newSub, city: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Login ID"
                  value={newSub.loginId}
                  onChange={(e) => setNewSub({ ...newSub, loginId: e.target.value })}
                  className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md"
                />
                <input
                  required
                  placeholder="Password"
                  value={newSub.loginPassword}
                  onChange={(e) => setNewSub({ ...newSub, loginPassword: e.target.value })}
                  className="h-8 px-2.5 text-xs font-mono-tabular bg-white border border-[#E4E4E7] rounded-md"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Forwarding..." : "Confirm Forward"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!createdInfo}
        onClose={() => setCreatedInfo(null)}
        title={`Sub-Agency Access — ${createdInfo?.name ?? ""}`}
        subtitle="Share these login details so the sub-agency can log in and manage their units."
      >
        {createdInfo && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2 text-xs font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-[#52525B]">Login ID:</span>
                <span className="font-semibold text-[#18181B]">{createdInfo.loginId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52525B]">Password:</span>
                <span className="font-semibold text-[#18181B]">{createdInfo.loginPassword}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `URL: ${window.location.origin}/agency-login\nLogin ID: ${createdInfo.loginId}\nPassword: ${createdInfo.loginPassword}`
                  );
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied!" : "Copy Details"}</span>
              </Button>
              <a
                href={`https://wa.me/${createdInfo.pocPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                  `Hi ${createdInfo.pocName}, your NoBrokerHood Agency Portal is ready:\nURL: ${window.location.origin}/agency-login\nLogin ID: ${createdInfo.loginId}\nPassword: ${createdInfo.loginPassword}`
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
