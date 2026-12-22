"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Pause, Play, MapPin } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { GpsMap } from "@/components/ui/GpsMap";
import { formatDate, formatDateTime } from "@/lib/utils";

interface CampaignInfo {
  id: string;
  name: string;
  brandName: string;
  assetType: string;
  trackingMode: string;
  totalTarget: number;
  startDate: string;
  endDate: string;
  referenceCreativeUrl: string;
  geofenceRadius: number;
  requirePlateOcr: boolean;
  status: string;
}

interface AllocationInfo {
  id: string;
  agencyName: string;
  allocatedUnits: number;
  submitted: number;
  approved: number;
  rejected: number;
  supervisorsCount: number;
  executorsCount: number;
}

interface SubmissionInfo {
  id: string;
  imageUrl: string;
  siteName: string;
  agencyName: string;
  supervisorName: string;
  executorName: string;
  executorPhone: string;
  gpsLat: number;
  gpsLng: number;
  distanceMeters: number;
  aiScore: number;
  flags?: string[];
  status: string;
  capturedAt: string;
}

export function CampaignDetailClient({
  campaign,
  allocations,
  submissions,
}: {
  campaign: CampaignInfo;
  allocations: AllocationInfo[];
  submissions: SubmissionInfo[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"AGENCIES" | "SUBMISSIONS" | "MAP">("SUBMISSIONS");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const toggleStatus = async () => {
    const next = campaign.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    await fetch("/api/admin/campaigns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: campaign.id, status: next }),
    });
    router.refresh();
  };

  const exportCsv = () => {
    const header = [
      "Submission ID",
      "Site / Unit",
      "Agency",
      "Supervisor",
      "Executor",
      "Phone",
      "GPS Lat",
      "GPS Lng",
      "Distance (m)",
      "AI Score",
      "Status",
      "Captured At",
    ];
    const rows = submissions.map((s) => [
      s.id,
      `"${s.siteName}"`,
      `"${s.agencyName}"`,
      `"${s.supervisorName}"`,
      `"${s.executorName}"`,
      s.executorPhone,
      s.gpsLat,
      s.gpsLng,
      s.distanceMeters,
      s.aiScore,
      s.status,
      s.capturedAt,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${campaign.name.toLowerCase().replace(/\s+/g, "-")}-proof-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const approvedCount = submissions.filter(
    (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Link href="/admin/campaigns">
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
              {campaign.brandName} · {campaign.assetType} · {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={toggleStatus}>
            {campaign.status === "ACTIVE" ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Campaign
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Resume Campaign
              </>
            )}
          </Button>
          <Button variant="primary" size="sm" onClick={exportCsv}>
            <Download className="w-3.5 h-3.5" /> Export CSV Report
          </Button>
        </div>
      </div>

      {/* Reference Creative + Stats */}
      <Card className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {campaign.referenceCreativeUrl && (
            <img
              src={campaign.referenceCreativeUrl}
              alt="Reference Creative"
              className="w-20 h-16 rounded-md object-cover border border-[#E4E4E7]"
            />
          )}
          <div>
            <p className="text-xs font-semibold text-[#18181B]">Reference Creative & Rules</p>
            <p className="text-xs text-[#52525B] mt-0.5">
              Geofence: <span className="font-mono-tabular">{campaign.geofenceRadius}m</span> · Plate OCR:{" "}
              <span className="font-medium">{campaign.requirePlateOcr ? "Enabled" : "Off"}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6 font-mono-tabular">
          <div>
            <p className="text-[11px] text-[#52525B]">Verified</p>
            <p className="text-lg font-bold text-[#15803D]">
              {approvedCount} / {campaign.totalTarget}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#52525B]">Total Uploads</p>
            <p className="text-lg font-bold text-[#18181B]">{submissions.length}</p>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E4E4E7]">
        {(["SUBMISSIONS", "AGENCIES", "MAP"] as const).map((t) => (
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
            {t === "SUBMISSIONS" && `Submissions (${submissions.length})`}
            {t === "AGENCIES" && `Agency Split (${allocations.length})`}
            {t === "MAP" && `GPS Pin Log (${submissions.length})`}
          </button>
        ))}
      </div>

      {tab === "AGENCIES" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Agency</th>
                <th className="py-2.5 px-3">Allocated</th>
                <th className="py-2.5 px-3">Submitted</th>
                <th className="py-2.5 px-3">Approved</th>
                <th className="py-2.5 px-3">Rejected</th>
                <th className="py-2.5 px-4">Field Team</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {allocations.map((a) => (
                <tr key={a.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3 px-4 font-semibold text-[#18181B]">{a.agencyName}</td>
                  <td className="py-3 px-3 font-mono-tabular">{a.allocatedUnits}</td>
                  <td className="py-3 px-3 font-mono-tabular">{a.submitted}</td>
                  <td className="py-3 px-3 font-mono-tabular text-[#15803D] font-semibold">{a.approved}</td>
                  <td className="py-3 px-3 font-mono-tabular text-[#DC2626]">{a.rejected}</td>
                  <td className="py-3 px-4 text-[#52525B]">
                    {a.supervisorsCount} Supervisors · {a.executorsCount} Executors
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "SUBMISSIONS" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {submissions.map((s) => (
            <Card key={s.id} className="overflow-hidden">
              <img
                src={s.imageUrl}
                alt={s.siteName}
                onClick={() => setLightboxUrl(s.imageUrl)}
                className="w-full h-48 object-contain bg-zinc-950 border-b border-[#E4E4E7] cursor-pointer hover:opacity-95"
              />
              <div className="p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#18181B]">{s.siteName}</p>
                    <p className="text-[11px] text-[#52525B]">
                      {s.agencyName} → {s.supervisorName} → {s.executorName}
                    </p>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                {s.flags && s.flags.length > 0 && (
                  <p className="text-[11px] text-[#52525B] bg-[#FAFAFA] border border-[#E4E4E7] rounded px-2 py-1">
                    {s.flags.join(" · ")}
                  </p>
                )}
                <div className="flex items-center justify-between text-[11px] text-[#52525B] font-mono-tabular pt-1 border-t border-[#E4E4E7]">
                  <span>AI {s.aiScore}% · {s.distanceMeters}m</span>
                  <span>{formatDateTime(s.capturedAt)}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "MAP" && (
        <Card className="p-4 space-y-3">
          <p className="text-xs text-[#52525B]">
            Verified GPS coordinates captured by field executors (click any pin on the map or row below to inspect):
          </p>
          <GpsMap
            pins={submissions.map((s) => ({
              id: s.id,
              label: s.siteName,
              sublabel: `${s.executorName} (${s.agencyName})`,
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
