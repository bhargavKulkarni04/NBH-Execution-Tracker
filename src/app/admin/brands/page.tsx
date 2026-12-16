import React from "react";
import { prisma } from "@/lib/db";
import { BrandsClient } from "@/components/admin/BrandsClient";

export const dynamic = "force-dynamic";

export default async function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;

  const [brands, assetTypes, agencies] = await Promise.all([
    prisma.brand.findMany({
      include: {
        campaigns: true,
        creditLedger: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.assetType.findMany({ orderBy: { name: "asc" } }),
    prisma.agency.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  const formatted = brands.map((b) => ({
    id: b.id,
    name: b.name,
    contactName: b.contactName,
    contactEmail: b.contactEmail,
    contactPhone: b.contactPhone,
    planName: b.planName,
    loginId: b.loginId,
    loginPassword: b.loginPassword,
    totalCredits: b.totalCredits,
    usedCredits: b.usedCredits,
    allowedModes: b.allowedModes,
    status: b.status,
    campaignsCount: b.campaigns.length,
    planExpiresAt: b.planExpiresAt?.toISOString() ?? null,
    ledger: b.creditLedger.map((l) => ({
      id: l.id,
      delta: l.delta,
      reason: l.reason,
      actor: l.actor,
      createdAt: l.createdAt.toISOString(),
    })),
  }));

  return (
    <BrandsClient
      brands={formatted}
      assetTypes={assetTypes.map((a) => a.name)}
      agencies={agencies.map((a) => ({
        id: a.id,
        name: a.name,
        pocName: a.pocName,
        pocPhone: a.pocPhone,
        pocEmail: a.pocEmail,
        city: a.city,
        loginId: a.loginId,
        loginPassword: a.loginPassword,
        totalCredits: a.totalCredits,
        status: a.status,
      }))}
      openCreateOnLoad={sp.new === "1"}
    />
  );
}
