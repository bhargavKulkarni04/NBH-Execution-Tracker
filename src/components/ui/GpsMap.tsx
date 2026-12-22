"use client";

import React, { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

export interface GpsPinItem {
  id: string;
  label: string;
  sublabel?: string;
  lat: number;
  lng: number;
}

export function GpsMap({ pins }: { pins: GpsPinItem[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<Record<string, import("leaflet").CircleMarker>>({});

  useEffect(() => {
    if (!containerRef.current || pins.length === 0) return;

    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current = {};

      const map = L.map(containerRef.current, {
        center: [pins[0].lat, pins[0].lng],
        zoom: 15,
        scrollWheelZoom: true,
      });
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const bounds: [number, number][] = [];

      pins.forEach((p) => {
        const coords: [number, number] = [p.lat, p.lng];
        bounds.push(coords);

        const marker = L.circleMarker(coords, {
          radius: 8,
          fillColor: "#FD3752",
          color: "#FFFFFF",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.95,
        }).addTo(map);

        const mapsUrl = `https://www.google.com/maps?q=${p.lat},${p.lng}`;
        marker.bindPopup(
          `<div style="font-family:system-ui,sans-serif;font-size:12px;line-height:1.4;">
            <div style="font-weight:600;color:#18181B;">${p.label}</div>
            ${p.sublabel ? `<div style="color:#52525B;font-size:11px;">${p.sublabel}</div>` : ""}
            <a href="${mapsUrl}" target="_blank" rel="noreferrer" style="color:#FD3752;font-weight:600;display:inline-block;margin-top:4px;text-decoration:none;">
              ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} ↗
            </a>
          </div>`
        );

        markersRef.current[p.id] = marker;
      });

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
      }
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [pins]);

  const focusPin = (p: GpsPinItem) => {
    const map = mapRef.current;
    const marker = markersRef.current[p.id];
    if (map && marker) {
      map.setView([p.lat, p.lng], 16, { animate: true });
      marker.openPopup();
    }
  };

  if (pins.length === 0) {
    return (
      <p className="text-xs text-[#52525B] text-center py-8">
        No GPS pins recorded yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        className="w-full h-[360px] rounded-lg border border-[#E4E4E7] overflow-hidden z-0 relative"
      />

      <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-md">
        {pins.map((p) => (
          <div
            key={p.id}
            onClick={() => focusPin(p)}
            className="p-3 flex items-center justify-between text-xs hover:bg-[#FAFAFA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#FD3752] shrink-0" />
              <div>
                <p className="font-semibold text-[#18181B]">{p.label}</p>
                {p.sublabel && <p className="text-[11px] text-[#52525B]">{p.sublabel}</p>}
              </div>
            </div>
            <a
              href={`https://www.google.com/maps?q=${p.lat},${p.lng}`}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="font-mono-tabular text-[#FD3752] hover:underline shrink-0"
            >
              {p.lat.toFixed(5)}, {p.lng.toFixed(5)} ↗
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
