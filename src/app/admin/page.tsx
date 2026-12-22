import React from "react";
import { prisma } from "@/lib/db";
import { OverviewClient } from "@/components/admin/OverviewClient";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [campaigns, brands, agencies, submissions] = await Promise.all([
    prisma.campaign.findMany({
      include: {
        brand: true,
        allocations: { include: { agency: true } },
        submissions: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.agency.findMany({ orderBy: { name: "asc" } }),
    prisma.submission.findMany({
      include: {
        campaign: { include: { brand: true } },
        executorLink: { include: { allocation: { include: { agency: true } } } },
        site: true,
      },
      orderBy: { capturedAt: "desc" },
    }),
  ]);

  const brandTotal = brands.reduce((acc, b) => acc + b.totalCredits, 0);
  const brandUsed = brands.reduce((acc, b) => acc + b.usedCredits, 0);
  const agencyDirectTotal = campaigns
    .filter((c) => !c.brandId)
    .reduce((acc, c) => acc + c.totalTarget, 0);
  const totalCredits = brandTotal + agencyDirectTotal;
  const usedCredits = brandUsed + agencyDirectTotal;
  const activeCampaignsCount = campaigns.filter((c) => c.status === "ACTIVE").length;
  const flaggedCount = submissions.filter((s) => s.status === "FLAGGED").length;
  const rejectedCount = submissions.filter((s) => s.status === "REJECTED").length;
  const approvedCount = submissions.filter(
    (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
  ).length;

  const formattedCampaigns = campaigns.map((c) => {
    const approved = c.submissions.filter(
      (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
    ).length;
    const flagged = c.submissions.filter((s) => s.status === "FLAGGED").length;
    const rejected = c.submissions.filter((s) => s.status === "REJECTED").length;

    return {
      id: c.id,
      name: c.name,
      brandId: c.brandId,
      brandName: c.brand?.name ?? "Agency Direct",
      assetType: c.assetType,
      trackingMode: c.trackingMode,
      totalTarget: c.totalTarget,
      approvedCount: approved,
      flaggedCount: flagged,
      rejectedCount: rejected,
      agencies: c.allocations.map((a) => ({
        id: a.agency.id,
        name: a.agency.name,
        units: a.allocatedUnits,
      })),
      endDate: c.endDate.toISOString(),
      status: c.status,
    };
  });

  const recentFlagged = submissions
    .filter((s) => s.status === "FLAGGED")
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      campaignName: s.campaign.name,
      brandName: s.campaign.brand?.name ?? "Agency Direct",
      agencyName: s.executorLink.allocation.agency.name,
      executorName: s.executorLink.executorName,
      siteName: s.site?.name ?? s.assetIdentifier ?? "Transit Unit",
      aiScore: s.aiScore,
      flags: JSON.parse(s.aiFlags || "[]") as string[],
      imageUrl: s.imageUrl,
      capturedAt: s.capturedAt.toISOString(),
    }));

  return (
    <OverviewClient
      kpis={{
        activeCampaigns: activeCampaignsCount,
        totalCampaigns: campaigns.length,
        totalCredits,
        usedCredits,
        flaggedCount,
        rejectedCount,
        approvedCount,
      }}
      campaigns={formattedCampaigns}
      brands={brands.map((b) => ({ id: b.id, name: b.name }))}
      agencies={agencies.map((a) => ({ id: a.id, name: a.name }))}
      recentFlagged={recentFlagged}
    />
  );
}
