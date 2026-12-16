"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2 } from "lucide-react";
import { Button, Card, Modal, StatusBadge } from "@/components/ui/primitives";

interface BrandRow {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  loginId: string;
  loginPassword: string;
  status: string;
}

export function AgencyBrandsClient({
  agencyName,
  brands,
}: {
  agencyName: string;
  brands: BrandRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    loginPassword: Math.random().toString(36).slice(-8),
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/agency/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setOpen(false);
        setForm({
          name: "",
          contactName: "",
          contactEmail: "",
          contactPhone: "",
          loginPassword: Math.random().toString(36).slice(-8),
        });
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#18181B]">Client Brands</h1>
          <p className="text-sm text-[#52525B]">
            Onboard view-only Client Brands under {agencyName} so they can watch live proof photos.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" /> Add Client Brand
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase text-[#52525B]">
                <th className="py-2.5 px-4">Brand & Contact</th>
                <th className="py-2.5 px-3">Login ID</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Share Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {brands.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-[#52525B]">
                    No client brands added yet.
                  </td>
                </tr>
              ) : (
                brands.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#18181B]">{b.name}</p>
                      <p className="text-[11px] text-[#52525B]">
                        {b.contactName} · {b.contactPhone}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[#52525B]">{b.loginId}</td>
                    <td className="py-3 px-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <a
                        href={`https://wa.me/${b.contactPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${b.contactName}, view your ${b.name} OOH campaign proofs at ${window.location.origin}/brand-login\nLogin ID: ${b.loginId}\nPassword: ${b.loginPassword}`)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button variant="outline" size="sm">
                          <Share2 className="w-3.5 h-3.5 text-[#FD3752]" /> WhatsApp
                        </Button>
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add View-Only Client Brand"
        subtitle="Creates a Brand login so your client can view their campaign proofs."
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <input
            required
            placeholder="Brand Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Contact Name"
              value={form.contactName}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
            <input
              required
              placeholder="Phone (WhatsApp)"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="email"
              placeholder="Contact Email (Login ID)"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full h-9 px-3 text-sm border border-[#E4E4E7] rounded-md"
            />
            <input
              required
              placeholder="Password"
              value={form.loginPassword}
              onChange={(e) => setForm({ ...form, loginPassword: e.target.value })}
              className="w-full h-9 px-3 text-sm font-mono-tabular border border-[#E4E4E7] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Adding..." : "Add Client Brand"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
