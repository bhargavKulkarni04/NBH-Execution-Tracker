"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2, Power, Copy, ExternalLink, Check } from "lucide-react";
import { Button, Card, Modal } from "@/components/ui/primitives";

interface LinkItem {
  id: string;
  name: string;
  phone: string;
  token: string;
  isActive: boolean;
  targetUnits?: number;
  uploads?: number;
}

interface CampaignLinks {
  id: string;
  name: string;
  assetType: string;
  totalTarget: number;
  supervisors: LinkItem[];
  executors: LinkItem[];
}

export function BrandLinksClient({ campaigns }: { campaigns: CampaignLinks[] }) {
  const router = useRouter();
  const [modalCampId, setModalCampId] = useState<string | null>(null);
  const [linkType, setLinkType] = useState<"EXECUTOR" | "SUPERVISOR">("EXECUTOR");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [targetUnits, setTargetUnits] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyLink = (id: string, path: string) => {
    navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCampId) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/brand/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: linkType,
          campaignId: modalCampId,
          name,
          phone,
          targetUnits,
        }),
      });
      if (res.ok) {
        setModalCampId(null);
        setName("");
        setPhone("");
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleLink = async (type: "SUPERVISOR" | "EXECUTOR", id: string) => {
    await fetch("/api/agency/links", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id }),
    });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#18181B]">Field Links (Supervisors & Executors)</h1>
        <p className="text-sm text-[#52525B]">
          Create direct Supervisor (`/s/...`) or Executor (`/e/...`) links for your campaigns.
        </p>
      </div>

      {campaigns.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#52525B]">
          No campaigns available yet.
        </Card>
      ) : (
        campaigns.map((c) => (
          <Card key={c.id} className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E4E4E7]">
              <div>
                <h2 className="text-base font-bold text-[#18181B]">{c.name}</h2>
                <p className="text-xs text-[#52525B]">
                  {c.assetType} · <strong className="font-mono-tabular">{c.totalTarget} units</strong>
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setModalCampId(c.id)}>
                <Plus className="w-3.5 h-3.5" /> Create Link
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-[#18181B] mb-2">
                  Supervisors ({c.supervisors.length})
                </p>
                <div className="space-y-2">
                  {c.supervisors.map((s) => (
                    <div key={s.id} className="p-2.5 border border-[#E4E4E7] rounded-md flex items-center justify-between">
                      <div>
                        <p className="font-semibold">{s.name}</p>
                        <a
                          href={`/s/${s.token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-mono-tabular text-[#FD3752] hover:underline inline-flex items-center gap-1"
                        >
                          /s/{s.token} <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => copyLink(s.id, `/s/${s.token}`)}>
                          {copiedId === s.id ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#15803D]">
                              <Check className="w-3.5 h-3.5" /> Copied!
                            </span>
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </Button>
                        <a
                          href={`https://wa.me/${s.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Supervisor Link: ${window.location.origin}/s/${s.token}`)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Button variant="outline" size="sm">
                            <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                          </Button>
                        </a>
                        <Button variant="ghost" size="sm" onClick={() => toggleLink("SUPERVISOR", s.id)}>
                          <Power className={`w-3.5 h-3.5 ${s.isActive ? "text-[#16A34A]" : "text-[#DC2626]"}`} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-semibold text-[#18181B] mb-2">
                  Executors ({c.executors.length})
                </p>
                <div className="space-y-2">
                  {c.executors.map((ex) => (
                    <div key={ex.id} className="p-2.5 border border-[#E4E4E7] rounded-md flex items-center justify-between">
                      <div>
                        <p className="font-semibold">
                          {ex.name}{" "}
                          <span className="font-mono-tabular text-[#15803D]">
                            ({ex.uploads ?? 0}/{ex.targetUnits})
                          </span>
                        </p>
                        <a
                          href={`/e/${ex.token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-mono-tabular text-[#FD3752] hover:underline inline-flex items-center gap-1"
                        >
                          /e/{ex.token} <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => copyLink(ex.id, `/e/${ex.token}`)}>
                          {copiedId === ex.id ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#15803D]">
                              <Check className="w-3.5 h-3.5" /> Copied!
                            </span>
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </Button>
                        <a
                          href={`https://wa.me/${ex.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Executor Camera Link: ${window.location.origin}/e/${ex.token}`)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Button variant="outline" size="sm">
                            <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                          </Button>
                        </a>
                        <Button variant="ghost" size="sm" onClick={() => toggleLink("EXECUTOR", ex.id)}>
                          <Power className={`w-3.5 h-3.5 ${ex.isActive ? "text-[#16A34A]" : "text-[#DC2626]"}`} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        ))
      )}

      <Modal
        open={!!modalCampId}
        onClose={() => setModalCampId(null)}
        title="Create Field Link"
        subtitle="Generate a unique Supervisor or Executor link."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(["EXECUTOR", "SUPERVISOR"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setLinkType(t)}
                className={`py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                  linkType === t ? "border-[#FD3752] bg-[#FFF1F2] text-[#FD3752]" : "border-[#E4E4E7]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            required
            placeholder="Full Name"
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
          {linkType === "EXECUTOR" && (
            <input
              type="number"
              min={1}
              value={targetUnits}
              onChange={(e) => setTargetUnits(Number(e.target.value))}
              placeholder="Target Units"
              className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
            />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalCampId(null)}>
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
