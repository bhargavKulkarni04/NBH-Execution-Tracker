"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, MapPin, Ban, CheckCircle2, XCircle } from "lucide-react";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";

interface CampaignInfo {
  id: string;
  name: string;
  assetType: string;
  trackingMode: string;
  totalTarget: number;
  startDate: string;
  endDate: string;
  status: string;
}

interface AllocationInfo {
  id: string;
  agencyName: string;
  pocName: string;
  allocatedUnits: number;
  submitted: number;
  approved: number;
  rejected: number;
}

interface CodeInfo {
  id: string;
  code: string;
  status: string;
  createdAt: string;
}

interface SubmissionInfo {
  id: string;
  imageUrl: string;
  unitLabel: string;
  agencyName: string;
  executorName: string;
  gpsLat: number;
  gpsLng: number;
  aiScore: number;
  status: string;
  capturedAt: string;
}

export function BrandCampaignDetailClient({
  campaign,
  allocations,
  codes,
  submissions,
}: {
  campaign: CampaignInfo;
  allocations: AllocationInfo[];
  codes: CodeInfo[];
  submissions: SubmissionInfo[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"AGENCIES" | "CODES" | "SUBMISSIONS" | "MAP">("AGENCIES");

  const voidCode = async (id: string) => {
    const res = await fetch("/api/brand/creatives", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) router.refresh();
  };

  const reviewSubmission = async (id: string, decision: "APPROVED" | "REJECTED") => {
    const res = await fetch("/api/brand/submissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        decision,
        rejectionReason: decision === "REJECTED" ? "Rejected by Brand" : undefined,
      }),
    });
    if (res.ok) router.refresh();
  };

  const exportCsv = () => {
    const header = ["ID", "Unit", "Agency", "Executor", "GPS Lat", "GPS Lng", "AI Score", "Status", "Captured At"];
    const rows = submissions.map((s) => [
      s.id,
      `"${s.unitLabel}"`,
      `"${s.agencyName}"`,
      `"${s.executorName}"`,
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
    a.download = `${campaign.name.toLowerCase().replace(/\s+/g, "-")}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Link href="/brand">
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
              {campaign.assetType} · {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)} · Target: {campaign.totalTarget} units
            </p>
          </div>
        </div>

        <Button variant="primary" size="sm" onClick={exportCsv}>
          <Download className="w-3.5 h-3.5" /> Export CSV Report
        </Button>
      </div>

      <div className="flex items-center gap-2 border-b border-[#E4E4E7]">
        {(["AGENCIES", "CODES", "SUBMISSIONS", "MAP"] as const).map((t) => (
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
            {t === "AGENCIES" && `Agencies (${allocations.length})`}
            {t === "CODES" && `Creative Codes (${codes.length})`}
            {t === "SUBMISSIONS" && `Proof Photos (${submissions.length})`}
            {t === "MAP" && `GPS Pins (${submissions.length})`}
          </button>
        ))}
      </div>

      {tab === "AGENCIES" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Agency & POC</th>
                <th className="py-2.5 px-3">Allocated</th>
                <th className="py-2.5 px-3">Submitted</th>
                <th className="py-2.5 px-3">Verified</th>
                <th className="py-2.5 px-4">Rejected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {allocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#52525B]">
                    No agencies assigned yet. Go to <strong>Agencies & Forward</strong> to assign one.
                  </td>
                </tr>
              ) : (
                allocations.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#18181B]">{a.agencyName}</p>
                      <p className="text-[11px] text-[#52525B]">{a.pocName}</p>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular">{a.allocatedUnits}</td>
                    <td className="py-3 px-3 font-mono-tabular">{a.submitted}</td>
                    <td className="py-3 px-3 font-mono-tabular text-[#15803D] font-semibold">
                      {a.approved}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[#DC2626]">{a.rejected}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "CODES" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Unique Code</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Issued At</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {codes.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-[#52525B]">
                    No creative codes generated yet. Go to <strong>Creative Generator</strong>.
                  </td>
                </tr>
              ) : (
                codes.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#18181B]">
                      {c.code}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={c.status === "USED" ? "APPROVED" : "ACTIVE"} />
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-[#52525B]">
                      {formatDateTime(c.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {c.status === "ISSUED" && (
                        <Button variant="ghost" size="sm" onClick={() => voidCode(c.id)} title="Void unused code">
                          <Ban className="w-3.5 h-3.5 text-[#DC2626]" />
                        </Button>
                      )}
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
                  className="w-full h-44 object-cover border-b border-[#E4E4E7]"
                />
                <div className="p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[#18181B]">{s.unitLabel}</p>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="text-[11px] text-[#52525B]">
                    {s.agencyName} · {s.executorName}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-[#52525B]">
                    AI {s.aiScore}% · {formatDateTime(s.capturedAt)}
                  </p>
                  {s.status === "FLAGGED" && (
                    <div className="flex items-center gap-2 pt-2 border-t border-[#E4E4E7]">
                      <Button
                        variant="success"
                        size="sm"
                        className="flex-1"
                        onClick={() => reviewSubmission(s.id, "APPROVED")}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        className="flex-1"
                        onClick={() => reviewSubmission(s.id, "REJECTED")}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "MAP" && (
        <Card className="p-4 space-y-2">
          {submissions.length === 0 ? (
            <p className="text-xs text-[#52525B] text-center py-6">No GPS pins recorded yet.</p>
          ) : (
            submissions.map((s) => (
              <div key={s.id} className="p-3 border border-[#E4E4E7] rounded-md flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#FD3752]" />
                  <span>{s.unitLabel} ({s.executorName})</span>
                </div>
                <a
                  href={`https://www.google.com/maps?q=${s.gpsLat},${s.gpsLng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono-tabular text-[#FD3752] hover:underline"
                >
                  {s.gpsLat.toFixed(5)}, {s.gpsLng.toFixed(5)} ↗
                </a>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
}
