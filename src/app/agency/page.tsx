import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AgencyOverviewClient } from "@/components/agency/AgencyOverviewClient";

export const dynamic = "force-dynamic";

export default async function AgencyOverviewPage() {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const [agency, assetTypesList, allBrands] = await Promise.all([
    prisma.agency.findUnique({
      where: { id: agencyId },
      include: {
        allocations: {
          include: {
            campaign: {
              include: { brand: true, creativeCodes: true },
            },
            executorLinks: { include: { submissions: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.assetType.findMany({ orderBy: { name: "asc" } }),
    prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
  ]);

  if (!agency || agency.status !== "ACTIVE") redirect("/agency-login");

  const clientBrands = allBrands.filter((b) => b.planName === `Via ${agency.name}`);
  const selectableBrands = clientBrands.length > 0 ? clientBrands : allBrands;

  const flaggedSubmissions = agency.allocations
    .flatMap((a) =>
      a.executorLinks.flatMap((el) =>
        el.submissions
          .filter((s) => s.status === "FLAGGED" || s.status === "REJECTED")
          .map((s) => {
            const parsedFlags = JSON.parse(s.aiFlags || "[]") as string[];
            return {
              id: s.id,
              campaignId: a.campaign.id,
              campaignName: a.campaign.name,
              executorName: el.executorName,
              status: s.status,
              aiScore: s.aiScore,
              reason: s.rejectionReason || parsedFlags.join(" · ") || "Needs review",
              imageUrl: s.imageUrl,
              capturedAt: s.capturedAt.toISOString(),
            };
          })
      )
    )
    .sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime())
    .slice(0, 8);

  const totalAllocatedUnits = agency.allocations.reduce((s, a) => s + a.allocatedUnits, 0);
  const effectiveTotalCredits = agency.totalCredits > 0 ? agency.totalCredits : totalAllocatedUnits;
  const effectiveRemaining =
    agency.totalCredits > 0
      ? Math.max(0, agency.totalCredits - agency.usedCredits)
      : totalAllocatedUnits;

  return (
    <AgencyOverviewClient
      agencyName={agency.name}
      totalCredits={effectiveTotalCredits}
      remainingCredits={effectiveRemaining}
      assetTypes={assetTypesList.map((a) => a.name)}
      brands={selectableBrands.map((b) => ({ id: b.id, name: b.name }))}
      canWorkWithBrands={agency.canWorkWithBrands}
      canCreateFieldLinks={agency.canCreateFieldLinks}
      flaggedSubmissions={flaggedSubmissions}
      campaigns={agency.allocations.map((a) => {
        const subs = a.executorLinks.flatMap((e) => e.submissions);
        const verifiedCount = subs.filter(
          (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
        ).length;
        const flaggedCount = subs.filter((s) => s.status === "FLAGGED").length;
        const rejectedCount = subs.filter((s) => s.status === "REJECTED").length;
        return {
          id: a.campaign.id,
          name: a.campaign.name,
          brandId: a.campaign.brandId,
          brandName: a.campaign.brand?.name ?? "Unassigned",
          assetType: a.campaign.assetType,
          allocatedUnits: a.allocatedUnits,
          codesIssued: a.campaign.creativeCodes.length,
          uploadsCount: subs.length,
          verifiedCount,
          flaggedCount,
          rejectedCount,
          startDate: a.campaign.startDate.toISOString(),
          endDate: a.campaign.endDate.toISOString(),
          status: a.campaign.status,
        };
      })}
    />
  );
}
