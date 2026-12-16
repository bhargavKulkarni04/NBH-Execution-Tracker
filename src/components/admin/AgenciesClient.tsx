"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Link2, Power, Search, ShieldCheck, ShieldOff } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";

interface LinkInfo {
  id: string;
  name: string;
  phone: string;
  token: string;
  campaignName: string;
  isActive: boolean;
  submissionsCount?: number;
}

interface AgencyItem {
  id: string;
  name: string;
  pocName: string;
  pocPhone: string;
  pocEmail: string;
  city: string;
  status: string;
  activeCampaigns: number;
  totalSubs: number;
  approvalRate: number;
  rejectionRate: number;
  supervisorLinks: LinkInfo[];
  executorLinks: LinkInfo[];
}

export function AgenciesClient({ agencies }: { agencies: AgencyItem[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [linksAgency, setLinksAgency] = useState<AgencyItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    pocName: "",
    pocPhone: "",
    pocEmail: "",
    city: "Bengaluru",
  });

  const filtered = agencies.filter(
    (a) =>
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.city.toLowerCase().includes(search.toLowerCase()) ||
      a.pocName.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setCreateOpen(false);
        setForm({ name: "", pocName: "", pocPhone: "", pocEmail: "", city: "Bengaluru" });
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAgencyStatus = async (agency: AgencyItem) => {
    await fetch("/api/admin/agencies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: agency.id, action: "TOGGLE_STATUS" }),
    });
    router.refresh();
  };

  const toggleLink = async (
    agencyId: string,
    action: "TOGGLE_EXECUTOR_LINK" | "TOGGLE_SUPERVISOR_LINK",
    linkId: string
  ) => {
    await fetch("/api/admin/agencies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: agencyId, action, linkId }),
    });
    router.refresh();
    // Update local modal state optimistically
    if (linksAgency) {
      setLinksAgency({
        ...linksAgency,
        supervisorLinks:
          action === "TOGGLE_SUPERVISOR_LINK"
            ? linksAgency.supervisorLinks.map((l) =>
                l.id === linkId ? { ...l, isActive: !l.isActive } : l
              )
            : linksAgency.supervisorLinks,
        executorLinks:
          action === "TOGGLE_EXECUTOR_LINK"
            ? linksAgency.executorLinks.map((l) =>
                l.id === linkId ? { ...l, isActive: !l.isActive } : l
              )
            : linksAgency.executorLinks,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Agencies & Link Governance</h1>
          <p className="text-sm text-[#52525B]">
            Monitor execution quality, rejection rates, and kill-switch active field links.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Onboard Agency</span>
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] flex items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search agency, POC, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <span className="text-xs text-[#52525B] font-mono-tabular">
            {filtered.length} agencies
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Agency & POC</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3">Campaigns</th>
                <th className="py-2.5 px-3">Quality Scorecard</th>
                <th className="py-2.5 px-3">Field Links</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] text-xs">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#18181B]">{a.name}</p>
                    <p className="text-[11px] text-[#52525B]">
                      {a.pocName} · {a.pocPhone}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-[#52525B]">{a.city}</td>
                  <td className="py-3 px-3 font-mono-tabular font-medium">
                    {a.activeCampaigns}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span className="text-[#15803D] font-semibold">
                        {a.approvalRate}% Pass
                      </span>
                      <span className="text-[#71717A]">·</span>
                      <span
                        className={
                          a.rejectionRate > 20
                            ? "text-[#DC2626] font-semibold"
                            : "text-[#52525B]"
                        }
                      >
                        {a.rejectionRate}% Reject
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52525B]">
                      {a.totalSubs} total uploads
                    </p>
                  </td>
                  <td className="py-3 px-3 font-mono-tabular text-[#52525B]">
                    {a.supervisorLinks.length} Sup · {a.executorLinks.length} Exec
                  </td>
                  <td className="py-3 px-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLinksAgency(a)}
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#FD3752]" />
                        <span>Links</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleAgencyStatus(a)}
                        title={a.status === "ACTIVE" ? "Suspend Agency" : "Activate Agency"}
                      >
                        <Power
                          className={`w-3.5 h-3.5 ${
                            a.status === "ACTIVE" ? "text-[#16A34A]" : "text-[#DC2626]"
                          }`}
                        />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Onboard Agency Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Onboard Agency / Vendor"
        subtitle="Add a field execution agency to receive brand campaign allocations."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1">Agency Name</label>
            <input
              required
              placeholder="e.g., Horizon BTL Solutions"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">POC Name</label>
              <input
                required
                value={form.pocName}
                onChange={(e) => setForm({ ...form, pocName: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Phone</label>
              <input
                required
                value={form.pocPhone}
                onChange={(e) => setForm({ ...form, pocPhone: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">Email</label>
              <input
                required
                type="email"
                value={form.pocEmail}
                onChange={(e) => setForm({ ...form, pocEmail: e.target.value })}
                className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Saving..." : "Onboard Agency"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Link Kill-Switch Modal */}
      <Modal
        open={!!linksAgency}
        onClose={() => setLinksAgency(null)}
        title={`Field Links — ${linksAgency?.name ?? ""}`}
        subtitle="Super Admin kill-switch: immediately pause or restore any Supervisor or Executor link."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          <div>
            <h3 className="font-semibold text-[#18181B] mb-2">
              Supervisor Links ({linksAgency?.supervisorLinks.length ?? 0})
            </h3>
            {linksAgency?.supervisorLinks.length === 0 ? (
              <p className="text-[#52525B]">No supervisor links created yet.</p>
            ) : (
              <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-md">
                {linksAgency?.supervisorLinks.map((l) => (
                  <div key={l.id} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#18181B]">
                        {l.name} <span className="font-normal text-[#52525B]">({l.phone})</span>
                      </p>
                      <p className="text-[11px] text-[#52525B] font-mono-tabular">
                        {l.campaignName} · /s/{l.token}
                      </p>
                    </div>
                    <Button
                      variant={l.isActive ? "outline" : "danger"}
                      size="sm"
                      onClick={() =>
                        toggleLink(linksAgency.id, "TOGGLE_SUPERVISOR_LINK", l.id)
                      }
                    >
                      {l.isActive ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" /> Active (Revoke)
                        </>
                      ) : (
                        <>
                          <ShieldOff className="w-3.5 h-3.5" /> Revoked (Restore)
                        </>
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="font-semibold text-[#18181B] mb-2">
              Executor Links ({linksAgency?.executorLinks.length ?? 0})
            </h3>
            {linksAgency?.executorLinks.length === 0 ? (
              <p className="text-[#52525B]">No executor links created yet.</p>
            ) : (
              <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] rounded-md">
                {linksAgency?.executorLinks.map((l) => (
                  <div key={l.id} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#18181B]">
                        {l.name} <span className="font-normal text-[#52525B]">({l.phone})</span>
                      </p>
                      <p className="text-[11px] text-[#52525B] font-mono-tabular">
                        {l.campaignName} · /e/{l.token} · {l.submissionsCount ?? 0} uploads
                      </p>
                    </div>
                    <Button
                      variant={l.isActive ? "outline" : "danger"}
                      size="sm"
                      onClick={() =>
                        toggleLink(linksAgency.id, "TOGGLE_EXECUTOR_LINK", l.id)
                      }
                    >
                      {l.isActive ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" /> Active (Revoke)
                        </>
                      ) : (
                        <>
                          <ShieldOff className="w-3.5 h-3.5" /> Revoked (Restore)
                        </>
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
