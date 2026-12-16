"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Search, Layers, Truck, Building, Store } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";

interface AssetItem {
  id: string;
  name: string;
  category: string;
  unitsGranted: number;
  brandsCount: number;
}

const PRESET_ASSETS: { name: string; category: "Transit media" | "Outdoor" | "Retail and POSM" }[] = [
  { name: "Auto hood", category: "Transit media" },
  { name: "Cab headrest", category: "Transit media" },
  { name: "Bus", category: "Transit media" },
  { name: "Train", category: "Transit media" },
  { name: "Billboard", category: "Outdoor" },
  { name: "No parking board", category: "Outdoor" },
  { name: "Pole kiosk", category: "Outdoor" },
  { name: "Shop board", category: "Retail and POSM" },
];

const CATEGORY_BADGE: Record<string, string> = {
  "Transit media": "bg-[#FFF1F2] text-[#FD3752] border-[#FECDD3]",
  Outdoor: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  "Retail and POSM": "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
};

export function AssetTypesClient({ assets }: { assets: AssetItem[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Transit media");
  const [customCategory, setCustomCategory] = useState("");
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const allCategories = Array.from(
    new Set([
      "Transit media",
      "Outdoor",
      "Retail and POSM",
      ...assets.map((a) => a.category),
    ])
  );

  const addAsset = async (assetName: string, assetCategory: string) => {
    const finalCategory = isAddingCategory ? customCategory.trim() : assetCategory;
    if (!assetName.trim() || !finalCategory || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/admin/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: assetName.trim(), category: finalCategory }),
      });
      if (!res.ok) throw new Error("Asset already exists or invalid.");
      setName("");
      if (isAddingCategory) {
        setCategory(finalCategory);
        setCustomCategory("");
        setIsAddingCategory(false);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add asset");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/assets?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  };

  const existingNames = new Set(assets.map((a) => a.name.toLowerCase()));
  const availablePresets = PRESET_ASSETS.filter(
    (p) => !existingNames.has(p.name.toLowerCase())
  );

  const filtered = useMemo(() => {
    return assets.filter((a) => {
      const matchesSearch = a.name.toLowerCase().includes(search.toLowerCase());
      const matchesCat = catFilter === "ALL" || a.category === catFilter;
      return matchesSearch && matchesCat;
    });
  }, [assets, search, catFilter]);

  const counts = {
    total: assets.length,
    transit: assets.filter((a) => a.category === "Transit media").length,
    outdoor: assets.filter((a) => a.category === "Outdoor").length,
    retail: assets.filter((a) => a.category === "Retail and POSM").length,
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#18181B]">OOH Asset Types</h1>
        <p className="text-sm text-[#52525B]">
          Manage the OOH media catalog you grant to Brands—autos, cabs, billboards, buses, trains, and retail boards.
        </p>
      </div>

      {/* Category Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <p className="text-xs text-[#52525B]">Total Assets</p>
          <p className="text-xl font-bold font-mono-tabular text-[#18181B] mt-0.5">{counts.total}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-[#52525B]">Transit Media</p>
          <p className="text-xl font-bold font-mono-tabular text-[#FD3752] mt-0.5">{counts.transit}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-[#52525B]">Outdoor</p>
          <p className="text-xl font-bold font-mono-tabular text-[#1D4ED8] mt-0.5">{counts.outdoor}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-[#52525B]">Retail & POSM</p>
          <p className="text-xl font-bold font-mono-tabular text-[#15803D] mt-0.5">{counts.retail}</p>
        </Card>
      </div>

      {/* Add Asset + Quick Presets */}
      <Card className="p-4 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAsset(name, category);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            placeholder="New asset, e.g. Metro train"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
          />
          {isAddingCategory ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="New category name..."
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="h-9 px-3 text-sm bg-white border border-[#FD3752] rounded-md focus:outline-none"
                autoFocus
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddingCategory(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <select
              value={category}
              onChange={(e) => {
                if (e.target.value === "__NEW__") {
                  setIsAddingCategory(true);
                } else {
                  setCategory(e.target.value);
                }
              }}
              className="h-9 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752] cursor-pointer"
            >
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__NEW__">+ Add new category...</option>
            </select>
          )}
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting || !name.trim() || (isAddingCategory && !customCategory.trim())}
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? "Adding..." : "Add Asset"}</span>
          </Button>
        </form>

        {error && <p className="text-xs text-[#DC2626]">{error}</p>}

        {availablePresets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#52525B]">Quick add:</span>
            {availablePresets.map((p) => (
              <button
                key={p.name}
                type="button"
                disabled={submitting}
                onClick={() => addAsset(p.name, p.category)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white border border-[#E4E4E7] text-[#18181B] hover:border-[#FD3752] hover:text-[#FD3752] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {p.name}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Catalog Table */}
      <Card className="overflow-hidden">
        <div className="p-3.5 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["ALL", ...allCategories] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCatFilter(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  catFilter === tab
                    ? "bg-[#FD3752] text-white"
                    : "text-[#52525B] hover:bg-[#F4F4F5]"
                }`}
              >
                {tab === "ALL" ? `All (${assets.length})` : tab}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search assets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Asset</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Units Granted</th>
                <th className="py-2.5 px-3">Brands</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#52525B]">
                    No asset types found. Use <strong>Quick add</strong> or the form above.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4 font-semibold text-[#18181B]">{a.name}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full border ${
                          CATEGORY_BADGE[a.category] ?? "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]"
                        }`}
                      >
                        {a.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular font-medium text-[#18181B]">
                      {a.unitsGranted.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                      {a.brandsCount}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {a.unitsGranted === 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(a.id)}
                          title="Delete unused asset"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
