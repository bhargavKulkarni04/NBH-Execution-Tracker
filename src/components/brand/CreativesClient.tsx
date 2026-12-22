"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import JSZip from "jszip";
import { Download, Upload } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";

interface CampaignOption {
  id: string;
  name: string;
  assetType: string;
  totalTarget: number;
  issuedCount: number;
  recentCodes: string[];
}

type Placement =
  | "top-left"
  | "top-right"
  | "center"
  | "bottom-left"
  | "bottom"
  | "bottom-right";

export function CreativesClient({
  brandName,
  campaigns,
}: {
  brandName: string;
  campaigns: CampaignOption[];
}) {
  const router = useRouter();
  const isViewOnly = useReadOnly();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "");
  const [prefix, setPrefix] = useState(brandName.slice(0, 3).toUpperCase() || "NBH");
  const [count, setCount] = useState(10);
  const [placement, setPlacement] = useState<Placement>("bottom");
  const [codeSize, setCodeSize] = useState(28);
  const [boxStyle, setBoxStyle] = useState<"white" | "black">("white");
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [lastBatchCount, setLastBatchCount] = useState<number | null>(null);

  const selectedCampaign = campaigns.find((c) => c.id === campaignId);
  const remaining = selectedCampaign
    ? selectedCampaign.totalTarget - selectedCampaign.issuedCount
    : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setArtworkUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const renderStampedBlob = async (imgSrc: string, code: string): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 1200;
        canvas.height = img.naturalHeight || 800;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const fontSize = Math.max(18, Math.round((codeSize / 600) * canvas.width));
        ctx.font = `700 ${fontSize}px monospace`;
        const metrics = ctx.measureText(code);
        const padX = Math.round(fontSize * 0.6);
        const padY = Math.round(fontSize * 0.4);
        const boxW = metrics.width + padX * 2;
        const boxH = fontSize + padY * 2;
        const margin = Math.round(canvas.width * 0.04);

        let x = (canvas.width - boxW) / 2;
        let y = canvas.height - boxH - margin;

        if (placement === "top-left") {
          x = margin;
          y = margin;
        } else if (placement === "top-right") {
          x = canvas.width - boxW - margin;
          y = margin;
        } else if (placement === "center") {
          x = (canvas.width - boxW) / 2;
          y = (canvas.height - boxH) / 2;
        } else if (placement === "bottom-left") {
          x = margin;
          y = canvas.height - boxH - margin;
        } else if (placement === "bottom-right") {
          x = canvas.width - boxW - margin;
          y = canvas.height - boxH - margin;
        }

        ctx.fillStyle = boxStyle === "white" ? "#FFFFFF" : "#18181B";
        ctx.fillRect(x, y, boxW, boxH);
        ctx.strokeStyle = "#E4E4E7";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, boxW, boxH);

        ctx.fillStyle = boxStyle === "white" ? "#18181B" : "#FFFFFF";
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(code, x + boxW / 2, y + boxH / 2);

        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to export image"));
        }, "image/png");
      };
      img.onerror = () => reject(new Error("Failed to load artwork"));
      img.src = imgSrc;
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCampaign) return;
    if (!artworkUrl) {
      setError("Please upload your Brand artwork image first.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/brand/creatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: selectedCampaign.id,
          prefix: prefix.trim().toUpperCase(),
          count: Number(count),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate codes");

      const codes: string[] = data.codes;
      const zip = new JSZip();
      for (const code of codes) {
        const blob = await renderStampedBlob(artworkUrl, code);
        zip.file(`${code}.png`, blob);
      }
      zip.file("codes.csv", ["code", ...codes].join("\n"));

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${prefix.toUpperCase()}-${codes.length}-creatives.zip`;
      a.click();
      URL.revokeObjectURL(url);

      setLastBatchCount(codes.length);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const placementClass: Record<Placement, string> = {
    "top-left": "top-4 left-4",
    "top-right": "top-4 right-4",
    center: "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
    "bottom-left": "bottom-4 left-4",
    bottom: "bottom-4 left-1/2 -translate-x-1/2",
    "bottom-right": "bottom-4 right-4",
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#18181B]">Unique-Coded Creative Generator</h1>
        <p className="text-sm text-[#52525B]">
          Upload your artwork once. We stamp a unique code on every copy and export a print-ready ZIP.
        </p>
      </div>

      {campaigns.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#52525B]">
          No campaigns granted yet. Ask NoBrokerHood Super Admin to grant your OOH campaign first.
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Artwork Upload & Live Stamp Preview */}
          <Card className="lg:col-span-7 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#18181B]">1. Upload Artwork & Preview Stamp</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{artworkUrl ? "Change Artwork" : "Upload Artwork"}</span>
              </Button>
            </div>

            <div className="relative w-full h-80 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] overflow-hidden flex items-center justify-center">
              {artworkUrl ? (
                <img
                  src={artworkUrl}
                  alt="Uploaded Creative"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-6">
                  <p className="text-sm font-semibold text-[#18181B]">No artwork uploaded yet</p>
                  <p className="text-xs text-[#52525B] mt-1">
                    Click <strong>Upload Artwork</strong> above to preview your poster with unique codes.
                  </p>
                </div>
              )}

              {/* Live Stamp Preview */}
              <div
                className={`absolute px-3 py-1.5 rounded font-mono-tabular font-bold border border-[#E4E4E7] ${
                  placementClass[placement]
                } ${boxStyle === "white" ? "bg-white text-[#18181B]" : "bg-[#18181B] text-white"}`}
                style={{ fontSize: `${Math.max(12, Math.round(codeSize * 0.65))}px` }}
              >
                {prefix.toUpperCase() || "NBH"}-7K3M9Q
              </div>
            </div>

            {lastBatchCount && (
              <p className="text-xs font-medium text-[#15803D] bg-[#DCFCE7] border border-[#BBF7D0] px-3 py-2 rounded-md">
                Generated & downloaded ZIP with {lastBatchCount} unique-coded creatives!
              </p>
            )}
          </Card>

          {/* Right: Settings & Generate */}
          <Card className="lg:col-span-5 p-5">
            <form onSubmit={handleGenerate} className="space-y-4">
              <p className="text-sm font-semibold text-[#18181B]">2. Code Settings</p>
              {error && (
                <p className="text-xs text-[#DC2626] bg-[#FEE2E2] p-2.5 rounded">{error}</p>
              )}

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">Campaign</label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.assetType})
                    </option>
                  ))}
                </select>
                {selectedCampaign && (
                  <p className="text-[11px] text-[#52525B] mt-1 font-mono-tabular">
                    Granted {selectedCampaign.totalTarget}, issued {selectedCampaign.issuedCount},{" "}
                    <strong className="text-[#FD3752]">{remaining} left</strong>.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    How many creatives
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, remaining)}
                    required
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    Code prefix (2–4 letters)
                  </label>
                  <input
                    type="text"
                    minLength={2}
                    maxLength={4}
                    required
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                    className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1.5">Placement</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["top-left", "Top left"],
                      ["top-right", "Top right"],
                      ["center", "Centre"],
                      ["bottom-left", "Bottom left"],
                      ["bottom", "Bottom"],
                      ["bottom-right", "Bottom right"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPlacement(val)}
                      className={`py-1.5 px-2 text-xs rounded border cursor-pointer ${
                        placement === val
                          ? "border-[#FD3752] bg-[#FFF1F2] text-[#FD3752] font-medium"
                          : "border-[#E4E4E7] bg-white text-[#52525B]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    Code size ({codeSize}px)
                  </label>
                  <input
                    type="range"
                    min={18}
                    max={48}
                    value={codeSize}
                    onChange={(e) => setCodeSize(Number(e.target.value))}
                    className="w-full accent-[#FD3752]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">Box style</label>
                  <select
                    value={boxStyle}
                    onChange={(e) => setBoxStyle(e.target.value as "white" | "black")}
                    className="w-full h-9 px-2.5 text-sm border border-[#E4E4E7] rounded-md bg-white"
                  >
                    <option value="white">White box (Black text)</option>
                    <option value="black">Black box (White text)</option>
                  </select>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                disabled={isViewOnly || generating || remaining <= 0}
              >
                <Download className="w-4 h-4" />
                <span>
                  {isViewOnly
                    ? "View-Only Access (Generation Disabled)"
                    : generating
                    ? "Generating ZIP..."
                    : `Generate ${count} Creatives & Download ZIP`}
                </span>
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
