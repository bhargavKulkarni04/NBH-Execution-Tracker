"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, MapPin, CheckCircle2, RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function ExecutorCameraClient({
  token,
  executorName,
  campaignName,
  brandName,
  assetType,
  referenceCreativeUrl,
  targetUnits,
  uploadedCount,
}: {
  token: string;
  executorName: string;
  campaignName: string;
  brandName: string;
  assetType: string;
  referenceCreativeUrl?: string;
  targetUnits: number;
  uploadedCount: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [gps, setGps] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gpsError, setGpsError] = useState("");
  const [addressInfo, setAddressInfo] = useState<{ title: string; detail: string } | null>(null);
  const [liveTime, setLiveTime] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [isWhatsAppWebView, setIsWhatsAppWebView] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [doneCount, setDoneCount] = useState(uploadedCount);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [justSavedCount, setJustSavedCount] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastGeoRef = useRef<{ lat: number; lng: number } | null>(null);
  const gpsActiveRef = useRef(false);
  const startingCameraRef = useRef(false);
  const consecutiveTimeoutsRef = useRef(0);
  const retryLocationRef = useRef<(() => void) | null>(null);

  // Re-attach active camera stream whenever the <video> element mounts after GPS unlocks
  useEffect(() => {
    if (gps && !gpsError && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
    }
  }, [gps, gpsError]);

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
      if (streamRef.current || startingCameraRef.current || !gpsActiveRef.current) return;
      if (navigator.mediaDevices?.getUserMedia) {
        startingCameraRef.current = true;
        navigator.mediaDevices
          .getUserMedia({ video: { facingMode: "environment" }, audio: false })
          .then((s) => {
            if (!gpsActiveRef.current) {
              // GPS was turned off while camera was opening
              s.getTracks().forEach((t) => t.stop());
              return;
            }
            streamRef.current = s;
            if (videoRef.current) videoRef.current.srcObject = s;
            setCameraError("");
          })
          .catch(() =>
            setCameraError("Camera blocked or unavailable. Allow camera access in Chrome.")
          )
          .finally(() => {
            startingCameraRef.current = false;
          });
      } else {
        setCameraError("Live camera requires HTTPS or localhost in Chrome.");
      }
    };

    const handleGpsSuccess = async (pos: GeolocationPosition) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      consecutiveTimeoutsRef.current = 0;
      gpsActiveRef.current = true;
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
    };

    const handleGpsError = (err?: GeolocationPositionError) => {
      // A single GPS timeout while already locked indoors shouldn't flicker the camera off
      if (err?.code === 3 && gpsActiveRef.current) {
        consecutiveTimeoutsRef.current += 1;
        if (consecutiveTimeoutsRef.current < 2) return;
      }
      gpsActiveRef.current = false;
      setGps(null);
      setAddressInfo(null);
      stopCamera();
      setGpsError(
        err?.code === 1
          ? "Location permission denied. Allow Location in browser settings to unlock camera."
          : "Location is OFF or unavailable. Turn ON GPS to unlock camera."
      );
    };

    let watchId: number | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let permStatus: PermissionStatus | null = null;

    const requestLocationNow = () => {
      if (!navigator.geolocation) return;
      setGpsError("");
      navigator.geolocation.getCurrentPosition(
        handleGpsSuccess,
        handleGpsError,
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    };
    retryLocationRef.current = requestLocationNow;

    if (navigator.geolocation) {
      // Trigger explicit permission prompt on load + start continuous watch
      requestLocationNow();
      watchId = navigator.geolocation.watchPosition(
        handleGpsSuccess,
        handleGpsError,
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );

      // Lightweight heartbeat only after GPS is active so it detects OS Location toggle OFF without flickering
      heartbeatTimer = setInterval(() => {
        if (!gpsActiveRef.current) return;
        navigator.geolocation.getCurrentPosition(
          () => {
            consecutiveTimeoutsRef.current = 0;
          },
          handleGpsError,
          { enableHighAccuracy: false, maximumAge: 2000, timeout: 3500 }
        );
      }, 4000);

      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: "geolocation" })
          .then((status) => {
            permStatus = status;
            status.onchange = () => {
              if (status.state === "denied") {
                handleGpsError();
              }
            };
          })
          .catch(() => {});
      }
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
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (permStatus) permStatus.onchange = null;
      if (watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
      gpsActiveRef.current = false;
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
    setShutterFlash(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setShutterFlash(false), 150);

    try {
      const rawW = video.videoWidth || 1280;
      const rawH = video.videoHeight || 720;
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
      const w = Math.round(rawW * scale);
      const h = Math.round(rawH * scale);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);

      const pad = Math.round(w * 0.025);
      const boxH = Math.max(96, Math.round(h * 0.17));
      const boxY = h - boxH - pad;
      const boxW = w - pad * 2;

      ctx.fillStyle = "rgba(9, 9, 11, 0.82)";
      ctx.beginPath();
      ctx.roundRect(pad, boxY, boxW, boxH, 10);
      ctx.fill();

      // Lightweight vector GPS badge (0ms, zero external network dependency)
      const badgeSize = Math.min(boxH - 18, 64);
      const badgeX = pad + 10;
      const badgeY = boxY + Math.round((boxH - badgeSize) / 2);

      ctx.fillStyle = "rgba(253, 55, 82, 0.16)";
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeSize, badgeSize, 8);
      ctx.fill();

      const cx = badgeX + badgeSize / 2;
      const cy = badgeY + badgeSize * 0.43;
      const r = badgeSize * 0.2;
      ctx.fillStyle = "#FD3752";
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI, 0, false);
      ctx.lineTo(cx, badgeY + badgeSize * 0.82);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      ctx.fill();

      const textX = badgeX + badgeSize + 12;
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
      ctx.font = `bold ${Math.max(13, Math.round(boxH * 0.16))}px sans-serif`;
      ctx.fillText(
        addressInfo?.title || "Live GPS Verified",
        textX,
        boxY + Math.round(boxH * 0.26),
        maxTextW
      );

      ctx.fillStyle = "#E4E4E7";
      ctx.font = `${Math.max(10, Math.round(boxH * 0.115))}px sans-serif`;
      const addrLine = addressInfo?.detail
        ? addressInfo.detail.slice(0, 68)
        : "NoBrokerHood Live Field Verification";
      ctx.fillText(addrLine, textX, boxY + Math.round(boxH * 0.45), maxTextW);

      ctx.fillStyle = "#FDE047";
      ctx.font = `bold ${Math.max(10, Math.round(boxH * 0.12))}px monospace`;
      ctx.fillText(
        `Lat ${gps.lat.toFixed(5)} · Long ${gps.lng.toFixed(5)} (±${gps.acc}m)`,
        textX,
        boxY + Math.round(boxH * 0.65),
        maxTextW
      );

      ctx.fillStyle = "#A1A1AA";
      ctx.font = `${Math.max(9, Math.round(boxH * 0.11))}px sans-serif`;
      ctx.fillText(
        `${nowStr} · ${executorName} · ${campaignName}`,
        textX,
        boxY + Math.round(boxH * 0.85),
        maxTextW
      );

      const imageDataUrl = canvas.toDataURL("image/jpeg", 0.72);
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
        const nextCount = doneCount + 1;
        setDoneCount(nextCount);
        setJustSavedCount(nextCount);
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = setTimeout(() => setJustSavedCount(null), 1200);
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Live Camera Viewfinder (dark inside) + Instant Capture Button */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-xl overflow-hidden border border-[#E5DDD0] bg-black flex items-center justify-center relative shadow-sm min-h-[300px]">
              {!gps || gpsError ? (
                <div className="p-8 text-center space-y-3 text-zinc-300">
                  <MapPin className="w-8 h-8 text-[#FD3752] mx-auto" />
                  <p className="text-sm font-semibold text-white">Camera Locked — Location Required</p>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                    {gpsError || "Turn ON GPS / Location on your device to unlock the live camera."}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => retryLocationRef.current?.()}
                    className="mx-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Enable / Retry Location
                  </Button>
                </div>
              ) : (
                <>
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-auto max-h-[70vh] object-contain" />
                  {shutterFlash && (
                    <div className="absolute inset-0 bg-white/80 pointer-events-none transition-opacity duration-150" />
                  )}
                  <div className="absolute top-2 inset-x-2 text-center pointer-events-none">
                    {justSavedCount !== null ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#15803D] text-white text-xs font-semibold shadow-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Captured ({justSavedCount}/{targetUnits})
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded bg-black/60 text-[11px] text-zinc-200">
                        Keep full ad + unique code clearly visible
                      </span>
                    )}
                  </div>
                  {/* Live GPS Verification Overlay (lightweight, zero external tile fetch) */}
                  <div className="absolute bottom-2 inset-x-2 p-2.5 rounded-lg bg-[#09090B]/85 backdrop-blur-xs border border-white/10 flex items-center gap-2.5 pointer-events-none">
                    <div className="w-10 h-10 rounded-lg bg-[#FD3752]/15 border border-[#FD3752]/40 flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5 text-[#FD3752]" />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight space-y-0.5">
                      <p className="text-[11px] font-bold text-white truncate">
                        {addressInfo?.title || "Live GPS Verified"}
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
              className={`w-full h-12 transition-colors ${
                justSavedCount !== null ? "!bg-[#15803D] hover:!bg-[#15803D]" : ""
              }`}
              disabled={capturing || !gps || !!gpsError}
              onClick={handleCaptureAndSubmit}
            >
              {justSavedCount !== null ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Saved!
                </>
              ) : (
                <>
                  <Camera className="w-5 h-5" />
                  {!gps || gpsError
                    ? "Turn ON Location to Capture"
                    : capturing
                      ? "Saving..."
                      : "Capture & Submit Live Photo"}
                </>
              )}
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
          </div>
        </div>
      </div>
    </div>
  );
}
