"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2, Copy, ExternalLink, Power, Check } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";

interface ExecutorRow {
  id: string;
  name: string;
  phone: string;
  token: string;
  targetUnits: number;
  uploads: number;
  approved: number;
  rejected: number;
  isActive: boolean;
}

export function SupervisorClient({
  supervisorLinkId,
  allocationId,
  supervisorName,
  campaignName,
  brandName,
  agencyName,
  assetType,
  allocatedUnits,
  executors,
}: {
  supervisorLinkId: string;
  allocationId: string;
  supervisorName: string;
  campaignName: string;
  brandName: string;
  agencyName: string;
  assetType: string;
  allocatedUnits: number;
  executors: ExecutorRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [targetUnits, setTargetUnits] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyLink = (id: string, token: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/e/${token}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleAddExecutor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/agency/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "EXECUTOR",
          allocationId,
          supervisorLinkId,
          name,
          phone,
          targetUnits: Number(targetUnits),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create executor link");
      setOpen(false);
      setName("");
      setPhone("");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create executor link");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleExecutor = async (id: string) => {
    await fetch("/api/agency/links", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "EXECUTOR", id, supervisorLinkId }),
    });
    router.refresh();
    if (busyId) return;
    setBusyId(id);
    try {
      await fetch("/api/agency/links", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "EXECUTOR", id, supervisorLinkId }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const totalUploads = executors.reduce((s, e) => s + e.uploads, 0);

  return (
    <div className="min-h-screen bg-white p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-4">
        <img src="/images/nbh-logo.png" alt="NoBrokerHood" className="h-8 w-auto" />
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#FFF1F2] text-[#FD3752] border border-[#FECDD3]">
          Supervisor: {supervisorName}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">{campaignName}</h1>
          <p className="text-xs text-[#52525B]">
            {brandName} · {agencyName} · {assetType} ·{" "}
            <strong className="font-mono-tabular text-[#18181B]">
              {totalUploads} / {allocatedUnits} uploaded
            </strong>
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
          <Plus className="w-3.5 h-3.5" /> Add Executor Link
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] font-semibold text-sm">
          Your Team Executors ({executors.length})
        </div>
        <div className="divide-y divide-[#E4E4E7] text-xs">
          {executors.length === 0 ? (
            <p className="p-8 text-center text-[#52525B]">
              No executors yet. Click <strong>Add Executor Link</strong> to create and share on WhatsApp.
            </p>
          ) : (
            executors.map((ex) => (
              <div key={ex.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#18181B]">{ex.name}</p>
                    <StatusBadge status={ex.isActive ? "ACTIVE" : "SUSPENDED"} />
                  </div>
                  <p className="text-[11px] font-mono-tabular text-[#52525B] mt-0.5">
                    {ex.phone} ·{" "}
                    <a
                      href={`/e/${ex.token}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#FD3752] hover:underline inline-flex items-center gap-1"
                    >
                      /e/{ex.token} <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#15803D] mr-2">
                    {ex.uploads}/{ex.targetUnits} uploaded
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyLink(ex.id, ex.token)}
                    title="Copy Link"
                  >
                    {copiedId === ex.id ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#15803D] font-medium">
                        <Check className="w-3.5 h-3.5" /> Copied!
                      </span>
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </Button>
                  <a
                    href={`https://wa.me/${ex.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${ex.name}, open your NoBrokerHood Camera Link for ${campaignName}: ${window.location.origin}/e/${ex.token}`)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm">
                      <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                    </Button>
                  </a>
                  <Button variant="ghost" size="sm" disabled={busyId === ex.id} onClick={() => toggleExecutor(ex.id)}>
                    <Power className={`w-3.5 h-3.5 ${ex.isActive ? "text-[#16A34A]" : "text-[#DC2626]"}`} />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Executor & Generate Link"
        subtitle="Creates a live camera link for your field executor."
      >
        <form onSubmit={handleAddExecutor} className="space-y-3.5">
          {error && <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2 rounded">{error}</p>}
          <input
            required
            placeholder="Executor Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
          />
          <input
            required
            placeholder="Phone (WhatsApp)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
          />
          <input
            type="number"
            min={1}
            required
            placeholder="Target Units"
            value={targetUnits}
            onChange={(e) => setTargetUnits(Number(e.target.value))}
            className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Creating..." : "Generate Link"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
