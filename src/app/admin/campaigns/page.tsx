import React from "react";
import { prisma } from "@/lib/db";
import { CampaignsClient } from "@/components/admin/CampaignsClient";

export const dynamic = "force-dynamic";

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const [campaigns, brands, agencies] = await Promise.all([
    prisma.campaign.findMany({
      include: {
        brand: true,
        allocations: { include: { agency: true } },
        submissions: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
    prisma.agency.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
  ]);

  const formattedCampaigns = campaigns.map((c) => ({
    id: c.id,
    name: c.name,
    brandName: c.brand?.name ?? "Agency Direct",
    assetType: c.assetType,
    trackingMode: c.trackingMode,
    totalTarget: c.totalTarget,
    approvedCount: c.submissions.filter(
      (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
    ).length,
    flaggedCount: c.submissions.filter((s) => s.status === "FLAGGED").length,
    rejectedCount: c.submissions.filter((s) => s.status === "REJECTED").length,
    agencies: c.allocations.map((a) => a.agency.name),
    startDate: c.startDate.toISOString(),
    endDate: c.endDate.toISOString(),
    status: c.status,
  }));

  return (
    <CampaignsClient
      campaigns={formattedCampaigns}
      brands={brands.map((b) => ({
        id: b.id,
        name: b.name,
        remainingCredits: b.totalCredits - b.usedCredits,
      }))}
      agencies={agencies.map((a) => ({ id: a.id, name: a.name }))}
      openCreateOnLoad={sp.new === "1"}
    />
  );
}
