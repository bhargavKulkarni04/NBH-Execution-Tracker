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

function getOsmTileInfo(lat: number, lng: number, zoom = 16) {
  const n = Math.pow(2, zoom);
  const xFloat = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFloat =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const tileX = Math.floor(xFloat);
  const tileY = Math.floor(yFloat);
  return {
    url: `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`,
    fracX: xFloat - tileX,
    fracY: yFloat - tileY,
  };
}

export function ExecutorCameraClient({
  token,
  executorName,
  campaignName,
  brandName,
  assetType,
  referenceCreativeUrl,
  targetUnits,
  uploadedCount,
  recentSubmissions,
}: {
  token: string;
  executorName: string;
  campaignName: string;
  brandName: string;
  assetType: string;
  referenceCreativeUrl?: string;
  targetUnits: number;
  uploadedCount: number;
  recentSubmissions: RecentSub[];
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [gps, setGps] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gpsError, setGpsError] = useState("");
  const [addressInfo, setAddressInfo] = useState<{ title: string; detail: string } | null>(null);
  const [liveTime, setLiveTime] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [isWhatsAppWebView, setIsWhatsAppWebView] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [doneCount, setDoneCount] = useState(uploadedCount);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const lastGeoRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && /WhatsApp/i.test(navigator.userAgent)) {
      setIsWhatsAppWebView(true);
    }

    const stopCamera = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const startCamera = () => {
      if (streamRef.current) return;
      if (navigator.mediaDevices?.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ video: { facingMode: "environment" }, audio: false })
          .then((s) => {
            streamRef.current = s;
            if (videoRef.current) videoRef.current.srcObject = s;
            setCameraError("");
          })
          .catch(() =>
            setCameraError("Camera blocked or unavailable. Allow camera access in Chrome.")
          );
      } else {
        setCameraError("Live camera requires HTTPS or localhost in Chrome.");
      }
    };

    let watchId: number | null = null;
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setGpsError("");
          setGps({
            lat,
            lng,
            acc: Math.round(pos.coords.accuracy),
          });
          startCamera();

          const prev = lastGeoRef.current;
          const movedEnough =
            !prev ||
            Math.abs(prev.lat - lat) > 0.0005 ||
            Math.abs(prev.lng - lng) > 0.0005;
          if (movedEnough) {
            lastGeoRef.current = { lat, lng };
            try {
              const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`
              );
              if (res.ok) {
                const data = await res.json();
                const a = data.address || {};
                const city = a.city || a.town || a.village || a.suburb || "Live Location";
                const state = a.state || "";
                const country = a.country || "";
                const title = [city, state, country].filter(Boolean).join(", ");
                const detail = data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
                setAddressInfo({ title, detail });
              }
            } catch {
              // Keep coordinates-only fallback if offline
            }
          }
        },
        (err) => {
          setGps(null);
          setAddressInfo(null);
          stopCamera();
          setGpsError(
            err.code === 1
              ? "Location permission denied. Turn ON Location to unlock camera."
              : "Location is OFF or unavailable. Turn ON GPS to unlock camera."
          );
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    } else {
      setGpsError("GPS is not supported on this device.");
    }

    const updateClock = () =>
      setLiveTime(
        new Date().toLocaleString("en-IN", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    updateClock();
    const clockTimer = setInterval(updateClock, 1000);

    return () => {
      clearInterval(clockTimer);
      if (watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
      stopCamera();
    };
  }, []);

  const handleCaptureAndSubmit = async () => {
    if (!gps || gpsError) {
      setErrorMsg("Location must be ON to capture and upload proof.");
      return;
    }
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setErrorMsg("Camera stream is not active yet.");
      return;
    }
    setCapturing(true);
    setErrorMsg("");
    setMessage("");

    try {
      const canvas = document.createElement("canvas");
      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);

      const pad = Math.round(w * 0.025);
      const boxH = Math.max(120, Math.round(h * 0.18));
      const boxY = h - boxH - pad;
      const boxW = w - pad * 2;

      ctx.fillStyle = "rgba(9, 9, 11, 0.78)";
      ctx.beginPath();
      ctx.roundRect(pad, boxY, boxW, boxH, 10);
      ctx.fill();

      const mapSize = boxH - 16;
      const mapX = pad + 8;
      const mapY = boxY + 8;

      try {
        const zoom = 16;
        const n = Math.pow(2, zoom);
        const xFloat = ((gps.lng + 180) / 360) * n;
        const latRad = (gps.lat * Math.PI) / 180;
        const yFloat =
          ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
        const tileX = Math.floor(xFloat);
        const tileY = Math.floor(yFloat);
        const fracX = xFloat - tileX;
        const fracY = yFloat - tileY;

        const tileImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`;
        });

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(mapX, mapY, mapSize, mapSize, 6);
        ctx.clip();
        ctx.drawImage(tileImg, mapX, mapY, mapSize, mapSize);
        const pinX = mapX + fracX * mapSize;
        const pinY = mapY + fracY * mapSize;
        ctx.fillStyle = "#FD3752";
        ctx.beginPath();
        ctx.arc(pinX, pinY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();
        ctx.restore();
      } catch {
        ctx.fillStyle = "#18181B";
        ctx.fillRect(mapX, mapY, mapSize, mapSize);
      }

      const textX = mapX + mapSize + 12;
      const maxTextW = boxW - (textX - pad) - 12;
      const nowStr = new Date().toLocaleString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `bold ${Math.max(14, Math.round(boxH * 0.16))}px sans-serif`;
      ctx.fillText(
        addressInfo?.title || "Live GPS Location",
        textX,
        boxY + Math.round(boxH * 0.25),
        maxTextW
      );

      ctx.fillStyle = "#E4E4E7";
      ctx.font = `${Math.max(11, Math.round(boxH * 0.115))}px sans-serif`;
      const addrLine = addressInfo?.detail
        ? addressInfo.detail.slice(0, 68)
        : "NoBrokerHood Live Field Verification";
      ctx.fillText(addrLine, textX, boxY + Math.round(boxH * 0.44), maxTextW);

      ctx.fillStyle = "#FDE047";
      ctx.font = `bold ${Math.max(11, Math.round(boxH * 0.12))}px monospace`;
      ctx.fillText(
        `Lat ${gps.lat.toFixed(5)} · Long ${gps.lng.toFixed(5)} (±${gps.acc}m)`,
        textX,
        boxY + Math.round(boxH * 0.64),
        maxTextW
      );

      ctx.fillStyle = "#A1A1AA";
      ctx.font = `${Math.max(10, Math.round(boxH * 0.11))}px sans-serif`;
      ctx.fillText(
        `${nowStr} · ${executorName} · ${campaignName}`,
        textX,
        boxY + Math.round(boxH * 0.84),
        maxTextW
      );

      const imageDataUrl = canvas.toDataURL("image/jpeg", 0.85);
      const res = await fetch("/api/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          imageDataUrl,
          gpsLat: gps.lat,
          gpsLng: gps.lng,
          gpsAccuracy: gps.acc,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setDoneCount((c) => c + 1);
        setMessage("Photo captured & saved!");
        router.refresh();
      } else {
        setErrorMsg(data.error || "Upload failed. Please retry.");
      }
    } catch {
      setErrorMsg("Network error. Please retry.");
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#18181B]">
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
          <img src="/images/nbh-logo.png" alt="NoBrokerHood" className="h-8 w-auto bg-white rounded px-2 py-0.5 border border-[#E5DDD0]" />
          <span className="text-xs font-mono-tabular font-semibold px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#E5DDD0] text-[#18181B]">
            {doneCount} / {targetUnits} done
          </span>
        </div>

        {isWhatsAppWebView && (
          <div className="p-2.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Opened inside WhatsApp. Tap <strong>⋮ → Open in Chrome</strong> for reliable camera & GPS.</span>
          </div>
        )}

        {cameraError && <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] border border-[#FECACA] p-2.5 rounded-md">{cameraError}</p>}
        {errorMsg && <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] border border-[#FECACA] p-2.5 rounded-md">{errorMsg}</p>}
        {message && (
          <p className="text-xs text-[#15803D] bg-[#DCFCE7] border border-[#BBF7D0] p-2.5 rounded-md flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> {message}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Live Camera Viewfinder (dark inside) + Instant Capture Button */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-xl overflow-hidden border border-[#E5DDD0] bg-black flex items-center justify-center relative shadow-sm min-h-[300px]">
              {!gps || gpsError ? (
                <div className="p-8 text-center space-y-2 text-zinc-300">
                  <MapPin className="w-8 h-8 text-[#FD3752] mx-auto" />
                  <p className="text-sm font-semibold text-white">Camera Locked — Location Required</p>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                    {gpsError || "Turn ON GPS / Location on your device to unlock the live camera."}
                  </p>
                </div>
              ) : (
                <>
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-auto max-h-[70vh] object-contain" />
                  <div className="absolute top-2 inset-x-2 text-center pointer-events-none">
                    <span className="px-2.5 py-1 rounded bg-black/60 text-[11px] text-zinc-200">
                      Keep full ad + unique code clearly visible
                    </span>
                  </div>
                  {/* Live GPS Map Camera Overlay (visible before clicking) */}
                  <div className="absolute bottom-2 inset-x-2 p-2 rounded-lg bg-[#09090B]/80 backdrop-blur-xs border border-white/10 flex items-center gap-2.5 pointer-events-none">
                    {(() => {
                      const tile = getOsmTileInfo(gps.lat, gps.lng);
                      return (
                        <div className="w-14 h-14 rounded overflow-hidden relative shrink-0 border border-white/20 bg-zinc-900">
                          <img src={tile.url} alt="Live Map" className="w-full h-full object-cover" />
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#FD3752] border-2 border-white absolute -translate-x-1/2 -translate-y-1/2"
                            style={{ left: `${tile.fracX * 100}%`, top: `${tile.fracY * 100}%` }}
                          />
                        </div>
                      );
                    })()}
                    <div className="min-w-0 flex-1 leading-tight space-y-0.5">
                      <p className="text-[11px] font-bold text-white truncate">
                        {addressInfo?.title || "Live GPS Location"}
                      </p>
                      <p className="text-[9px] text-zinc-300 truncate">
                        {addressInfo?.detail || "NoBrokerHood Live Field Verification"}
                      </p>
                      <p className="text-[10px] font-mono-tabular font-semibold text-yellow-300">
                        {`Lat ${gps.lat.toFixed(5)} · Long ${gps.lng.toFixed(5)} (±${gps.acc}m)`}
                      </p>
                      <p className="text-[9px] text-zinc-400 truncate">
                        {liveTime} · {executorName}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full h-12"
              disabled={capturing || !gps || !!gpsError}
              onClick={handleCaptureAndSubmit}
            >
              <Camera className="w-5 h-5" />
              {!gps || gpsError
                ? "Turn ON Location to Capture"
                : capturing
                  ? "Capturing..."
                  : "Capture & Submit Live Photo"}
            </Button>
          </div>

          {/* Right: Campaign Info, GPS Status & Recent Uploads */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E5DDD0] flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#FD3752]">{brandName} · {assetType}</p>
                <h1 className="text-base font-bold text-[#18181B]">{campaignName}</h1>
                <p className="text-xs text-[#52525B]">
                  {executorName} ·{" "}
                  {gps ? (
                    <span className="text-[#15803D] font-medium inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> GPS Locked (±{gps.acc}m)
                    </span>
                  ) : (
                    <span className="text-[#B45309]">Acquiring GPS...</span>
                  )}
                </p>
              </div>
              {referenceCreativeUrl && (
                <img
                  src={referenceCreativeUrl}
                  alt="Sample Ad"
                  className="w-16 h-16 rounded-md object-cover border border-[#E5DDD0] shrink-0"
                />
              )}
            </div>

            {recentSubmissions.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E5DDD0] space-y-2.5">
                <p className="text-xs font-semibold text-[#18181B]">
                  Recent Uploads ({recentSubmissions.length})
                </p>
                <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
                  {recentSubmissions.map((s) => (
                    <div key={s.id} className="p-2.5 rounded-lg bg-white border border-[#E5DDD0] flex items-center gap-3 text-xs">
                      <img src={s.imageUrl} alt={s.code} className="w-10 h-10 rounded object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular font-semibold text-[#18181B]">{s.code}</span>
                          <StatusBadge status={s.status} />
                        </div>
                        {s.rejectionReason && (
                          <p className="text-[11px] text-[#DC2626] mt-0.5">{s.rejectionReason}</p>
                        )}
                        <p className="text-[10px] text-[#52525B] font-mono-tabular">
                          {formatDateTime(s.capturedAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
