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

  return (
    <AgencyOverviewClient
      agencyName={agency.name}
      totalCredits={agency.totalCredits}
      remainingCredits={Math.max(0, agency.totalCredits - agency.usedCredits)}
      assetTypes={assetTypesList.map((a) => a.name)}
      brands={selectableBrands.map((b) => ({ id: b.id, name: b.name }))}
      canWorkWithBrands={agency.canWorkWithBrands}
      canCreateFieldLinks={agency.canCreateFieldLinks}
      campaigns={agency.allocations.map((a) => ({
        id: a.campaign.id,
        name: a.campaign.name,
        brandName: a.campaign.brand?.name ?? agency.name,
        assetType: a.campaign.assetType,
        allocatedUnits: a.allocatedUnits,
        codesIssued: a.campaign.creativeCodes.length,
        uploadsCount: a.executorLinks.reduce((s, e) => s + e.submissions.length, 0),
        startDate: a.campaign.startDate.toISOString(),
        endDate: a.campaign.endDate.toISOString(),
        status: a.campaign.status,
      }))}
    />
  );
}
