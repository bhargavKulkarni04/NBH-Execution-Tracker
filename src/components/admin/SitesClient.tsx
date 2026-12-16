"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Upload, MapPin, Search } from "lucide-react";
import { Button, Card, Modal } from "@/components/ui/primitives";

interface SiteItem {
  id: string;
  name: string;
  address: string;
  city: string;
  zone: string;
  lat: number;
  lng: number;
  geofenceRadius: number;
  executionsCount: number;
}

export function SitesClient({ sites }: { sites: SiteItem[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [addOpen, setAddOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    address: "",
    city: "Bengaluru",
    zone: "East",
    lat: 12.9716,
    lng: 77.5946,
    geofenceRadius: 150,
  });

  const [csvText, setCsvText] = useState(
    "Salarpuria Sattva Divinity,Mysore Road,Bengaluru,West,12.9489,77.5214,200\nLodha Bellissimo,Mahalaxmi,Mumbai,South,18.9854,72.8258,200"
  );

  const cities = Array.from(new Set(sites.map((s) => s.city)));
  const filtered = sites.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.address.toLowerCase().includes(search.toLowerCase());
    const matchesCity = cityFilter === "ALL" || s.city === cityFilter;
    return matchesSearch && matchesCity;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          lat: Number(form.lat),
          lng: Number(form.lng),
          geofenceRadius: Number(form.geofenceRadius),
        }),
      });
      if (res.ok) {
        setAddOpen(false);
        setForm({
          name: "",
          address: "",
          city: "Bengaluru",
          zone: "East",
          lat: 12.9716,
          lng: 77.5946,
          geofenceRadius: 150,
        });
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const rows = csvText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, address, city, zone, lat, lng, geofenceRadius] = line
            .split(",")
            .map((p) => p.trim());
          return {
            name,
            address: address || city,
            city: city || "Bengaluru",
            zone: zone || "Central",
            lat: Number(lat),
            lng: Number(lng),
            geofenceRadius: Number(geofenceRadius) || 150,
          };
        })
        .filter((r) => r.name && !Number.isNaN(r.lat) && !Number.isNaN(r.lng));

      if (rows.length === 0) return;
      const res = await fetch("/api/admin/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sites: rows }),
      });
      if (res.ok) {
        setCsvOpen(false);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Societies & Sites Master</h1>
          <p className="text-sm text-[#52525B]">
            Master list of societies with Lat/Lng coordinates and geofence radii.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="md" onClick={() => setCsvOpen(true)}>
            <Upload className="w-4 h-4" />
            <span>Bulk CSV Import</span>
          </Button>
          <Button variant="primary" size="md" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Add Society</span>
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search society or address..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-[#E4E4E7] rounded-md cursor-pointer"
            >
              <option value="ALL">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <span className="text-xs text-[#52525B] font-mono-tabular">
            {filtered.length} societies
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Society Name & Address</th>
                <th className="py-2.5 px-3">City / Zone</th>
                <th className="py-2.5 px-3">Coordinates (Lat, Lng)</th>
                <th className="py-2.5 px-3">Geofence</th>
                <th className="py-2.5 px-4 text-right">Executions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] text-xs">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#18181B] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#FD3752] shrink-0" />
                      {s.name}
                    </p>
                    <p className="text-[11px] text-[#52525B] pl-5">{s.address}</p>
                  </td>
                  <td className="py-3 px-3 text-[#52525B]">
                    {s.city} · {s.zone}
                  </td>
                  <td className="py-3 px-3 font-mono-tabular text-[#18181B]">
                    {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
                  </td>
                  <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                    {s.geofenceRadius}m
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                    {s.executionsCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Society Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Society / Site"
        subtitle="Register a society with GPS coordinates for geofence verification."
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Society Name</label>
            <input
              required
              placeholder="e.g., Prestige Shantiniketan"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Address</label>
            <input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Zone</label>
              <input
                required
                value={form.zone}
                onChange={(e) => setForm({ ...form, zone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Latitude</label>
              <input
                required
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Longitude</label>
              <input
                required
                type="number"
                step="any"
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Radius (m)</label>
              <input
                required
                type="number"
                min={50}
                value={form.geofenceRadius}
                onChange={(e) => setForm({ ...form, geofenceRadius: Number(e.target.value) })}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Society"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Bulk CSV Import"
        subtitle="Format: Name, Address, City, Zone, Lat, Lng, GeofenceRadius(m)"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCsvImport} className="space-y-3.5">
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 text-xs font-mono-tabular border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCsvOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Importing..." : "Import Societies"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
