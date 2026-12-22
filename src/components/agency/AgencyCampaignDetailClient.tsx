"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, MapPin } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { GpsMap } from "@/components/ui/GpsMap";
import { formatDate, formatDateTime } from "@/lib/utils";

interface CampaignInfo {
  id: string;
  name: string;
  brandName: string;
  assetType: string;
  allocatedUnits: number;
  startDate: string;
  endDate: string;
  status: string;
}

interface ExecutorRow {
  id: string;
  name: string;
  phone: string;
  token: string;
  targetUnits: number;
  submitted: number;
  approved: number;
  rejected: number;
  isActive: boolean;
}

interface CodeRow {
  id: string;
  code: string;
  status: string;
  createdAt: string;
}

interface SubmissionRow {
  id: string;
  imageUrl: string;
  unitLabel: string;
  executorName: string;
  executorPhone: string;
  gpsLat: number;
  gpsLng: number;
  aiScore: number;
  flags?: string[];
  rejectionReason?: string | null;
  status: string;
  capturedAt: string;
}

export function AgencyCampaignDetailClient({
  campaign,
  executors,
  codes,
  submissions,
}: {
  campaign: CampaignInfo;
  executors: ExecutorRow[];
  codes: CodeRow[];
  submissions: SubmissionRow[];
}) {
  const [tab, setTab] = useState<"EXECUTORS" | "SUBMISSIONS" | "CODES" | "MAP">("EXECUTORS");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const exportCsv = () => {
    const header = ["ID", "Unit/Code", "Executor", "Phone", "GPS Lat", "GPS Lng", "AI Score", "Status", "Captured At"];
    const rows = submissions.map((s) => [
      s.id,
      `"${s.unitLabel}"`,
      `"${s.executorName}"`,
      s.executorPhone,
      s.gpsLat,
      s.gpsLng,
      s.aiScore,
      s.status,
      s.capturedAt,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${campaign.name.toLowerCase().replace(/\s+/g, "-")}-agency-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Link href="/agency">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#18181B]">{campaign.name}</h1>
              <StatusBadge status={campaign.status} />
            </div>
            <p className="text-xs text-[#52525B]">
              {campaign.brandName} · {campaign.assetType} · {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)} · Target: {campaign.allocatedUnits} units
            </p>
          </div>
        </div>
        <Button variant="primary" size="sm" onClick={exportCsv}>
          <Download className="w-3.5 h-3.5" /> Export CSV Report
        </Button>
      </div>

      <div className="flex items-center gap-2 border-b border-[#E4E4E7]">
        {(["EXECUTORS", "SUBMISSIONS", "CODES", "MAP"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === t
                ? "border-[#FD3752] text-[#FD3752]"
                : "border-transparent text-[#52525B] hover:text-[#18181B]"
            }`}
          >
            {t === "EXECUTORS" && `Executors Activity (${executors.length})`}
            {t === "SUBMISSIONS" && `Proof Photos (${submissions.length})`}
            {t === "CODES" && `Creative Codes (${codes.length})`}
            {t === "MAP" && `GPS Pins (${submissions.length})`}
          </button>
        ))}
      </div>

      {tab === "EXECUTORS" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Executor</th>
                <th className="py-2.5 px-3">Target</th>
                <th className="py-2.5 px-3">Uploaded</th>
                <th className="py-2.5 px-3">Verified</th>
                <th className="py-2.5 px-3">Rejected</th>
                <th className="py-2.5 px-4 text-right">Link Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {executors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#52525B]">
                    No executors assigned yet. Go to <strong>Field Links</strong> to create one.
                  </td>
                </tr>
              ) : (
                executors.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#18181B]">{ex.name}</p>
                      <p className="text-[11px] font-mono-tabular text-[#52525B]">
                        {ex.phone} · /e/{ex.token}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular">{ex.targetUnits}</td>
                    <td className="py-3 px-3 font-mono-tabular">{ex.submitted}</td>
                    <td className="py-3 px-3 font-mono-tabular text-[#15803D] font-semibold">
                      {ex.approved}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#DC2626]">{ex.rejected}</td>
                    <td className="py-3 px-4 text-right">
                      <StatusBadge status={ex.isActive ? "ACTIVE" : "SUSPENDED"} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "SUBMISSIONS" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {submissions.length === 0 ? (
            <Card className="md:col-span-2 xl:col-span-3 p-8 text-center text-xs text-[#52525B]">
              No proof photos uploaded yet.
            </Card>
          ) : (
            submissions.map((s) => (
              <Card key={s.id} className="overflow-hidden">
                <img
                  src={s.imageUrl}
                  alt={s.unitLabel}
                  onClick={() => setLightboxUrl(s.imageUrl)}
                  className="w-full h-48 object-contain bg-zinc-950 border-b border-[#E4E4E7] cursor-pointer hover:opacity-95"
                />
                <div className="p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[#18181B]">{s.unitLabel}</p>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="text-[11px] text-[#52525B]">{s.executorName}</p>
                  {((s.flags && s.flags.length > 0) || s.rejectionReason) && (
                    <p className="text-[11px] text-[#52525B] bg-[#FAFAFA] border border-[#E4E4E7] rounded px-2 py-1">
                      {s.rejectionReason || s.flags?.join(" · ")}
                    </p>
                  )}
                  <p className="text-[11px] font-mono-tabular text-[#52525B]">
                    AI {s.aiScore}% · {formatDateTime(s.capturedAt)}
                  </p>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "CODES" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Unique Code</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4">Issued At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {codes.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-2.5 px-4 font-mono-tabular font-semibold">{c.code}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={c.status === "USED" ? "APPROVED" : "ACTIVE"} />
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[#52525B]">
                    {formatDateTime(c.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "MAP" && (
        <Card className="p-4 space-y-3">
          <p className="text-xs text-[#52525B]">
            Verified GPS coordinates captured by field executors (click any pin on the map or row below to inspect):
          </p>
          <GpsMap
            pins={submissions.map((s) => ({
              id: s.id,
              label: s.unitLabel,
              sublabel: s.executorName,
              lat: s.gpsLat,
              lng: s.gpsLng,
            }))}
          />
        </Card>
      )}

      <Modal
        open={!!lightboxUrl}
        onClose={() => setLightboxUrl(null)}
        title="Full Proof Photo"
        maxWidth="max-w-4xl"
      >
        {lightboxUrl && (
          <img
            src={lightboxUrl}
            alt="Full Proof"
            className="w-full max-h-[80vh] object-contain rounded-lg bg-zinc-950"
          />
        )}
      </Modal>
    </div>
  );
}
