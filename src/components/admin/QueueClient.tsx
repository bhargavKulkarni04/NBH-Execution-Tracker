"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MapPin,
  ZoomIn,
  CopyCheck,
} from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

interface QueueItem {
  id: string;
  campaignId: string;
  campaignName: string;
  brandName: string;
  assetType: string;
  referenceCreativeUrl: string;
  agencyName: string;
  supervisorName: string;
  executorName: string;
  executorPhone: string;
  siteName: string;
  imageUrl: string;
  duplicateMatchUrl: string | null;
  phash: string;
  gpsLat: number;
  gpsLng: number;
  gpsAccuracy: number;
  distanceMeters: number;
  aiScore: number;
  aiFlags: string[];
  status: string;
  rejectionReason: string | null;
  capturedAt: string;
}

const REJECT_REASONS = [
  "Blurry / Unreadable Creative",
  "Duplicate Photo (pHash Match)",
  "Outside Society Geofence",
  "Screen / Print Spoof Suspected",
  "Wrong Brand / Creative",
  "Ad Not Installed Properly",
];

export function QueueClient({
  submissions,
  initialFocusId,
  readOnly = false,
  reviewApiPath = "/api/admin/queue",
}: {
  submissions: QueueItem[];
  initialFocusId?: string;
  readOnly?: boolean;
  reviewApiPath?: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"FLAGGED" | "APPROVED" | "REJECTED" | "ALL">("FLAGGED");
  const [selectedId, setSelectedId] = useState<string | null>(initialFocusId ?? null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const visible = submissions.filter((s) => {
    if (filter === "ALL") return true;
    if (filter === "APPROVED") return s.status === "APPROVED" || s.status === "AUTO_APPROVED";
    return s.status === filter;
  });

  const activeItem =
    visible.find((s) => s.id === selectedId) ?? visible[0] ?? null;

  const handleDecision = useCallback(
    async (decision: "APPROVED" | "REJECTED", reason?: string) => {
      if (!activeItem || submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch(reviewApiPath, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: activeItem.id,
            decision,
            rejectionReason: reason,
          }),
        });
        if (res.ok) {
          setRejectModalOpen(false);
          setSelectedId(null);
          router.refresh();
        }
      } finally {
        setSubmitting(false);
      }
    },
    [activeItem, submitting, router, reviewApiPath]
  );

  // Keyboard shortcuts: A = Approve, R = Reject modal
  useEffect(() => {
    if (readOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (rejectModalOpen || zoomOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === "a" && activeItem) {
        handleDecision("APPROVED");
      } else if (e.key.toLowerCase() === "r" && activeItem) {
        setRejectModalOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeItem, rejectModalOpen, zoomOpen, handleDecision, readOnly]);

  const counts = {
    FLAGGED: submissions.filter((s) => s.status === "FLAGGED").length,
    APPROVED: submissions.filter((s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED").length,
    REJECTED: submissions.filter((s) => s.status === "REJECTED").length,
    ALL: submissions.length,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">
            {readOnly ? "Live Proof Feed (View-Only)" : "Live Proof Feed"}
          </h1>
          <p className="text-sm text-[#52525B]">
            Full visibility across all OOH proof photos, GPS telemetry, and AI verification status.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-[#E4E4E7]">
          {(["FLAGGED", "APPROVED", "REJECTED", "ALL"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setFilter(tab);
                setSelectedId(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === tab
                  ? "bg-[#FD3752] text-white"
                  : "text-[#52525B] hover:bg-[#F4F4F5]"
              }`}
            >
              {tab === "FLAGGED" && `Flagged (${counts.FLAGGED})`}
              {tab === "APPROVED" && `Approved (${counts.APPROVED})`}
              {tab === "REJECTED" && `Rejected (${counts.REJECTED})`}
              {tab === "ALL" && `All (${counts.ALL})`}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="p-12 text-center">
          <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#18181B]">Queue is clear!</p>
          <p className="text-sm text-[#52525B] mt-1">
            No submissions in the {filter.toLowerCase()} filter right now.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left List */}
          <Card className="lg:col-span-4 overflow-hidden max-h-[75vh] flex flex-col">
            <div className="p-3 border-b border-[#E4E4E7] bg-[#FAFAFA] text-xs font-semibold text-[#52525B]">
              {visible.length} Submissions
            </div>
            <div className="divide-y divide-[#E4E4E7] overflow-y-auto">
              {visible.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left p-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected ? "bg-[#FFF1F2] border-l-2 border-[#FD3752]" : "hover:bg-[#FAFAFA]"
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.siteName}
                      className="w-12 h-12 rounded object-cover border border-[#E4E4E7] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#18181B] truncate">
                          {item.siteName}
                        </p>
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#52525B]">
                          {item.aiScore}%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#52525B] truncate">
                        {item.brandName} · {item.executorName}
                      </p>
                      <div className="mt-1">
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Side-by-Side Reviewer */}
          {activeItem && (
            <Card className="lg:col-span-8 p-5 space-y-5">
              {/* Top Header + Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#18181B]">{activeItem.siteName}</h2>
                    <StatusBadge status={activeItem.status} />
                  </div>
                  <p className="text-xs text-[#52525B] mt-0.5">
                    {activeItem.brandName} → {activeItem.campaignName} ({activeItem.assetType})
                  </p>
                </div>
                {!readOnly && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="success"
                      size="sm"
                      disabled={submitting}
                      onClick={() => handleDecision("APPROVED")}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={submitting}
                      onClick={() => setRejectModalOpen(true)}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </Button>
                  </div>
                )}
              </div>

              {/* Flags Banner */}
              {activeItem.aiFlags.length > 0 && (
                <div className="p-3 rounded-md bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#92400E]">
                    <span className="font-semibold">System Flags: </span>
                    {activeItem.aiFlags.join(" · ")}
                  </div>
                </div>
              )}

              {/* Photo Comparison */}
              <div className={`grid grid-cols-1 ${activeItem.referenceCreativeUrl ? "md:grid-cols-2" : ""} gap-4`}>
                {activeItem.referenceCreativeUrl && (
                  <div>
                    <p className="text-xs font-semibold text-[#52525B] mb-1.5">
                      Reference Creative
                    </p>
                    <img
                      src={activeItem.referenceCreativeUrl}
                      alt="Reference Creative"
                      className="w-full h-56 object-contain bg-zinc-950 rounded-lg border border-[#E4E4E7]"
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-semibold text-[#52525B]">
                      Captured Proof Photo
                    </p>
                    <button
                      type="button"
                      onClick={() => setZoomOpen(true)}
                      className="text-xs text-[#FD3752] font-medium inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" /> Full View
                    </button>
                  </div>
                  <img
                    src={activeItem.imageUrl}
                    alt="Captured Proof"
                    onClick={() => setZoomOpen(true)}
                    className="w-full h-64 object-contain bg-zinc-950 rounded-lg border border-[#E4E4E7] cursor-pointer hover:opacity-95"
                  />
                </div>
              </div>

              {/* AI Reason & Flags (shown for both Accepted and Flagged/Rejected) */}
              {activeItem.aiFlags.length > 0 && (
                <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                    AI Verification Notes
                  </p>
                  <ul className="space-y-0.5 text-xs text-[#18181B]">
                    {activeItem.aiFlags.map((f: string, i: number) => (
                      <li key={i}>• {f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Duplicate Match Comparison if flagged */}
              {activeItem.duplicateMatchUrl && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-4">
                  <img
                    src={activeItem.duplicateMatchUrl}
                    alt="Previous Match"
                    className="w-16 h-16 rounded object-cover border border-[#FECACA] shrink-0"
                  />
                  <div className="text-xs text-[#991B1B]">
                    <p className="font-semibold flex items-center gap-1.5">
                      <CopyCheck className="w-4 h-4" /> Matching Previous Upload Detected
                    </p>
                    <p className="mt-0.5">
                      Perceptual hash (<span className="font-mono-tabular">{activeItem.phash}</span>) closely matches an earlier verified submission.
                    </p>
                  </div>
                </div>
              )}

              {/* Traceability & Telemetry */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E4E4E7] text-xs">
                <div>
                  <p className="text-[11px] text-[#52525B]">Agency → Supervisor</p>
                  <p className="font-medium text-[#18181B] mt-0.5">
                    {activeItem.agencyName}
                  </p>
                  <p className="text-[11px] text-[#52525B]">{activeItem.supervisorName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#52525B]">Executor</p>
                  <p className="font-medium text-[#18181B] mt-0.5">{activeItem.executorName}</p>
                  <p className="text-[11px] font-mono-tabular text-[#52525B]">
                    {activeItem.executorPhone}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#52525B]">GPS & Distance</p>
                  <a
                    href={`https://www.google.com/maps?q=${activeItem.gpsLat},${activeItem.gpsLng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tabular font-medium text-[#FD3752] hover:underline inline-flex items-center gap-1 mt-0.5"
                  >
                    <MapPin className="w-3 h-3" /> {activeItem.distanceMeters}m away
                  </a>
                  <p className="text-[11px] font-mono-tabular text-[#52525B]">
                    Acc: ±{activeItem.gpsAccuracy}m
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#52525B]">AI Score & Time</p>
                  <p className="font-mono-tabular font-semibold text-[#18181B] mt-0.5">
                    {activeItem.aiScore}% Match
                  </p>
                  <p className="text-[11px] font-mono-tabular text-[#52525B]">
                    {formatDateTime(activeItem.capturedAt)}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Reject Reason Modal */}
      <Modal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Submission"
        subtitle="Select a reason. This will immediately notify the Agency & Supervisor for a retake."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2">
            {REJECT_REASONS.map((r) => (
              <label
                key={r}
                className={`flex items-center gap-2.5 p-2.5 rounded-md border text-xs font-medium cursor-pointer ${
                  rejectReason === r
                    ? "border-[#FD3752] bg-[#FFF1F2] text-[#FD3752]"
                    : "border-[#E4E4E7] hover:bg-[#FAFAFA]"
                }`}
              >
                <input
                  type="radio"
                  name="rejectReason"
                  checked={rejectReason === r}
                  onChange={() => setRejectReason(r)}
                  className="accent-[#FD3752]"
                />
                {r}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={submitting}
              onClick={() => handleDecision("REJECTED", rejectReason)}
            >
              {submitting ? "Rejecting..." : "Confirm Reject"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Zoom Modal */}
      <Modal
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title={activeItem?.siteName ?? "Proof Photo"}
        maxWidth="max-w-3xl"
      >
        {activeItem && (
          <img
            src={activeItem.imageUrl}
            alt="Zoomed Proof"
            className="w-full max-h-[75vh] object-contain rounded-md"
          />
        )}
      </Modal>
    </div>
  );
}
