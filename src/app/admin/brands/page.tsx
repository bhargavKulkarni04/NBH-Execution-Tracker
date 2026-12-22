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
    prisma.agency.findMany({
      include: { allocations: { include: { campaign: true } } },
      orderBy: { createdAt: "desc" },
    }),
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
    canAssignAgencies: b.canAssignAgencies,
    canCreateFieldLinks: b.canCreateFieldLinks,
    accessLevel: b.accessLevel,
    status: b.status,
    campaignsCount: b.campaigns.length,
    campaigns: b.campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      assetType: c.assetType,
      totalTarget: c.totalTarget,
    })),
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
        canWorkWithBrands: a.canWorkWithBrands,
        canSubAssignAgencies: a.canSubAssignAgencies,
        canCreateFieldLinks: a.canCreateFieldLinks,
        accessLevel: a.accessLevel,
        tasks: a.allocations.map((al) => ({
          id: al.id,
          name: al.campaign.name,
          assetType: al.campaign.assetType,
          allocatedUnits: al.allocatedUnits,
        })),
        status: a.status,
      }))}
      openCreateOnLoad={sp.new === "1"}
    />
  );
}
