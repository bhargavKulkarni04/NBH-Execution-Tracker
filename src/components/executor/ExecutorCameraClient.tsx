"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, MapPin, CheckCircle2, RotateCcw, AlertTriangle } from "lucide-react";
import { Button, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

interface RecentSub {
  id: string;
  code: string;
  status: string;
  rejectionReason: string | null;
  imageUrl: string;
  capturedAt: string;
}

export function ExecutorCameraClient({
  token,
  executorName,
  campaignName,
  brandName,
  assetType,
  targetUnits,
  uploadedCount,
  recentSubmissions,
}: {
  token: string;
  executorName: string;
  campaignName: string;
  brandName: string;
  assetType: string;
  targetUnits: number;
  uploadedCount: number;
  recentSubmissions: RecentSub[];
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [gps, setGps] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [isWhatsAppWebView, setIsWhatsAppWebView] = useState(false);
  const [creativeCode, setCreativeCode] = useState("");
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [doneCount, setDoneCount] = useState(uploadedCount);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (typeof navigator !== "undefined" && /WhatsApp/i.test(navigator.userAgent)) {
      setIsWhatsAppWebView(true);
    }

    let stream: MediaStream | null = null;
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: "environment" }, audio: false })
        .then((s) => {
          stream = s;
          if (videoRef.current) videoRef.current.srcObject = s;
        })
        .catch(() =>
          setCameraError("Camera blocked or unavailable. Allow camera access in Chrome.")
        );
    } else {
      setCameraError("Live camera requires HTTPS or localhost in Chrome.");
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          setGps({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            acc: Math.round(pos.coords.accuracy),
          }),
        () => {},
        { enableHighAccuracy: true }
      );
    }

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setErrorMsg("Camera stream is not active yet.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedUrl(canvas.toDataURL("image/jpeg", 0.85));
    setErrorMsg("");
  };

  const handleSubmit = async () => {
    if (!capturedUrl) return;
    setSubmitting(true);
    setMessage("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          imageDataUrl: capturedUrl,
          gpsLat: gps?.lat ?? 0,
          gpsLng: gps?.lng ?? 0,
          gpsAccuracy: gps?.acc ?? 50,
          creativeCode,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setDoneCount((c) => c + 1);
        setCapturedUrl(null);
        setCreativeCode("");
        setMessage("Proof uploaded & synced!");
        router.refresh();
      } else {
        setErrorMsg(data.error || "Upload failed. Please retry.");
      }
    } catch {
      setErrorMsg("Network error. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-white flex flex-col p-4 max-w-md mx-auto space-y-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <img src="/images/nbh-logo.png" alt="NoBrokerHood" className="h-7 w-auto bg-white rounded px-1.5 py-0.5" />
        <span className="text-xs font-mono-tabular text-zinc-300">
          {doneCount} / {targetUnits} done
        </span>
      </div>

      {isWhatsAppWebView && (
        <div className="p-2.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Opened inside WhatsApp. Tap <strong>⋮ → Open in Chrome</strong> for reliable camera & GPS.</span>
        </div>
      )}

      <div className="space-y-1">
        <p className="text-xs font-semibold text-[#FD3752]">{brandName} · {assetType}</p>
        <h1 className="text-base font-bold">{campaignName}</h1>
        <p className="text-xs text-zinc-400">
          {executorName} ·{" "}
          {gps ? (
            <span className="text-emerald-400 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" /> GPS Locked (±{gps.acc}m)
            </span>
          ) : (
            <span className="text-amber-400">Acquiring GPS...</span>
          )}
        </p>
      </div>

      {cameraError && <p className="text-xs text-red-400 bg-red-950/40 p-2 rounded">{cameraError}</p>}
      {errorMsg && <p className="text-xs text-red-400 bg-red-950/40 p-2 rounded">{errorMsg}</p>}
      {message && (
        <p className="text-xs text-emerald-400 bg-emerald-950/40 p-2 rounded flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> {message}
        </p>
      )}

      <div className="rounded-xl overflow-hidden border border-zinc-800 bg-black aspect-[3/4] flex items-center justify-center relative">
        {capturedUrl ? (
          <img src={capturedUrl} alt="Captured" className="w-full h-full object-cover" />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        )}
        <div className="absolute bottom-2 inset-x-2 text-center pointer-events-none">
          <span className="px-2.5 py-1 rounded bg-black/60 text-[11px] text-zinc-200">
            Keep full ad + unique code clearly visible
          </span>
        </div>
      </div>

      <div className="space-y-3">
        <input
          type="text"
          placeholder="Unique Code on Poster (e.g. NBH-7K3M9Q)"
          value={creativeCode}
          onChange={(e) => setCreativeCode(e.target.value.toUpperCase())}
          className="w-full h-10 px-3 text-sm font-mono-tabular bg-zinc-900 border border-zinc-700 rounded-md text-white placeholder:text-zinc-500"
        />

        {capturedUrl ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setCapturedUrl(null)}>
              <RotateCcw className="w-4 h-4" /> Retake
            </Button>
            <Button variant="primary" disabled={submitting} onClick={handleSubmit}>
              {submitting ? "Uploading..." : "Submit Proof"}
            </Button>
          </div>
        ) : (
          <Button variant="primary" size="lg" className="w-full h-12" onClick={handleCapture}>
            <Camera className="w-5 h-5" /> Capture Live Photo
          </Button>
        )}
      </div>

      {/* Upload History & Retake Alerts */}
      {recentSubmissions.length > 0 && (
        <div className="pt-4 border-t border-zinc-800 space-y-2.5">
          <p className="text-xs font-semibold text-zinc-300">
            Recent Uploads ({recentSubmissions.length})
          </p>
          <div className="space-y-2">
            {recentSubmissions.map((s) => (
              <div key={s.id} className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center gap-3 text-xs">
                <img src={s.imageUrl} alt={s.code} className="w-10 h-10 rounded object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-white">{s.code}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  {s.rejectionReason && (
                    <p className="text-[11px] text-red-400 mt-0.5">{s.rejectionReason}</p>
                  )}
                  <p className="text-[10px] text-zinc-500 font-mono-tabular">
                    {formatDateTime(s.capturedAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
