"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2, Power, Copy, ExternalLink, Check, ArrowLeft, Search, ArrowRight } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";
import { useReadOnly } from "@/components/ui/ReadOnlyContext";
import { formatDate } from "@/lib/utils";

interface LinkItem {
  id: string;
  name: string;
  phone: string;
  token: string;
  isActive: boolean;
  targetUnits?: number;
  uploads?: number;
  createdAt?: string;
}

interface AllocationItem {
  id: string;
  campaignName: string;
  brandName: string;
  assetType: string;
  allocatedUnits: number;
  supervisors: LinkItem[];
  executors: LinkItem[];
}

export function AgencyDashboardClient({
  agencyName,
  permissions,
  allocations,
}: {
  agencyName: string;
  permissions: {
    canWorkWithBrands: boolean;
    canSubAssignAgencies: boolean;
    canCreateFieldLinks: boolean;
  };
  allocations: AllocationItem[];
}) {
  const router = useRouter();
  const isViewOnly = useReadOnly();
  const [selectedAllocId, setSelectedAllocId] = useState<string | null>(null);
  const [modalAllocId, setModalAllocId] = useState<string | null>(null);
  const [linkType, setLinkType] = useState<"EXECUTOR" | "SUPERVISOR">("EXECUTOR");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [targetUnits, setTargetUnits] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "SUPERVISOR" | "EXECUTOR">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const selectedAlloc = allocations.find((a) => a.id === selectedAllocId) ?? null;

  const filteredLinks = useMemo(() => {
    if (!selectedAlloc) return [];
    const combined = [
      ...selectedAlloc.supervisors.map((s) => ({ ...s, role: "SUPERVISOR" as const })),
      ...selectedAlloc.executors.map((e) => ({ ...e, role: "EXECUTOR" as const })),
    ];
    return combined.filter((item) => {
      if (roleFilter !== "ALL" && item.role !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !item.isActive) return false;
      if (statusFilter === "SUSPENDED" && item.isActive) return false;
      if (
        search &&
        !item.name.toLowerCase().includes(search.toLowerCase()) &&
        !item.phone.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      if (dateFrom && item.createdAt && item.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && item.createdAt && item.createdAt.slice(0, 10) > dateTo) return false;
      return true;
    });
  }, [selectedAlloc, roleFilter, statusFilter, search, dateFrom, dateTo]);

  const copyLink = (id: string, path: string) => {
    navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalAllocId) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/agency/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: linkType,
          allocationId: modalAllocId,
          name,
          phone,
          targetUnits,
        }),
      });
      if (res.ok) {
        setModalAllocId(null);
        setName("");
        setPhone("");
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleLink = async (type: "SUPERVISOR" | "EXECUTOR", id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await fetch("/api/agency/links", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Field Links (Supervisors & Executors)</h1>
          <p className="text-sm text-[#52525B]">
            {permissions.canCreateFieldLinks
              ? "Click a campaign asset to view, filter by date, and create Supervisor or Executor links."
              : "View-only access (Super Admin has disabled field link creation for this Agency)."}
          </p>
        </div>
        {selectedAlloc && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedAllocId(null)}>
              <ArrowLeft className="w-3.5 h-3.5" /> All Campaigns
            </Button>
            {!isViewOnly && permissions.canCreateFieldLinks && (
              <Button variant="primary" size="sm" onClick={() => setModalAllocId(selectedAlloc.id)}>
                <Plus className="w-3.5 h-3.5" /> Create Link
              </Button>
            )}
          </div>
        )}
      </div>

      {!selectedAlloc ? (
        allocations.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[#52525B]">
            No campaigns assigned to {agencyName} yet.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allocations.map((a) => (
              <div key={a.id} onClick={() => setSelectedAllocId(a.id)} className="cursor-pointer">
                <Card className="p-5 hover:border-[#FD3752] transition-colors space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#FD3752]">
                        {a.brandName} · {a.assetType}
                      </p>
                      <h2 className="text-base font-bold text-[#18181B] mt-0.5">{a.campaignName}</h2>
                    </div>
                    <span className="text-xs font-mono-tabular font-semibold px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E4E4E7]">
                      {a.allocatedUnits} units
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E4E4E7] text-xs text-[#52525B]">
                    <span>
                      {a.supervisors.length} Supervisors · {a.executors.length} Executors
                    </span>
                    <span className="font-semibold text-[#FD3752] inline-flex items-center gap-1">
                      Open <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-[#E4E4E7] space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#18181B]">{selectedAlloc.campaignName}</h2>
              <p className="text-xs text-[#52525B]">
                {selectedAlloc.brandName} · {selectedAlloc.assetType} · {selectedAlloc.allocatedUnits} units · {filteredLinks.length} links shown
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search name/phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 text-xs border border-[#E4E4E7] rounded-md"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as "ALL" | "SUPERVISOR" | "EXECUTOR")}
                className="h-8 px-2.5 text-xs border border-[#E4E4E7] rounded-md bg-white"
              >
                <option value="ALL">All Roles</option>
                <option value="SUPERVISOR">Supervisors</option>
                <option value="EXECUTOR">Executors</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "SUSPENDED")}
                className="h-8 px-2.5 text-xs border border-[#E4E4E7] rounded-md bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                title="From Date"
                className="h-8 px-2.5 text-xs border border-[#E4E4E7] rounded-md"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                title="To Date"
                className="h-8 px-2.5 text-xs border border-[#E4E4E7] rounded-md"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                  <th className="py-2.5 px-4">Person & Link</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Progress</th>
                  <th className="py-2.5 px-3">Created</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {filteredLinks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#52525B]">
                      No links match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredLinks.map((item) => {
                    const path = item.role === "SUPERVISOR" ? `/s/${item.token}` : `/e/${item.token}`;
                    return (
                      <tr key={item.id} className="hover:bg-[#FAFAFA]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#18181B]">{item.name}</p>
                          <a
                            href={path}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-mono-tabular text-[#FD3752] hover:underline inline-flex items-center gap-1"
                          >
                            {path} <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </td>
                        <td className="py-3 px-3 font-medium">
                          {item.role === "SUPERVISOR" ? "Supervisor" : "Executor"}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular">
                          {item.role === "EXECUTOR" ? `${item.uploads ?? 0}/${item.targetUnits ?? 50}` : "—"}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                          {item.createdAt ? formatDate(item.createdAt) : "—"}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={item.isActive ? "ACTIVE" : "SUSPENDED"} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button variant="ghost" size="sm" onClick={() => copyLink(item.id, path)}>
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-[#15803D]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </Button>
                            <a
                              href={`https://wa.me/${item.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                                `Hi ${item.name}, here is your NoBrokerHood OOH ${item.role.toLowerCase()} link:\n${typeof window !== "undefined" ? window.location.origin : ""}${path}`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Button variant="ghost" size="sm">
                                <Share2 className="w-3.5 h-3.5 text-[#FD3752]" />
                              </Button>
                            </a>
                            {!isViewOnly && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busyId === item.id}
                                onClick={() => toggleLink(item.role, item.id)}
                                title={item.isActive ? "Suspend link" : "Activate link"}
                              >
                                <Power className={`w-3.5 h-3.5 ${item.isActive ? "text-[#16A34A]" : "text-[#DC2626]"}`} />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={!!modalAllocId}
        onClose={() => setModalAllocId(null)}
        title="Create Field Link"
        subtitle="Generate a no-login link to send via WhatsApp."
      >
        <form onSubmit={handleCreateLink} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(["EXECUTOR", "SUPERVISOR"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setLinkType(t)}
                className={`py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                  linkType === t
                    ? "bg-[#FFF1F2] border-[#FD3752] text-[#FD3752]"
                    : "border-[#E4E4E7] text-[#52525B]"
                }`}
              >
                {t === "EXECUTOR" ? "Executor (/e/...)" : "Supervisor (/s/...)"}
              </button>
            ))}
          </div>
          <input
            required
            placeholder="Person Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
          />
          <input
            required
            placeholder="WhatsApp Phone (e.g. 9845000000)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
          />
          {linkType === "EXECUTOR" && (
            <input
              type="number"
              min={1}
              value={targetUnits}
              onChange={(e) => setTargetUnits(Number(e.target.value))}
              placeholder="Target Units"
              className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
            />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalAllocId(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Creating..." : "Create Link"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
