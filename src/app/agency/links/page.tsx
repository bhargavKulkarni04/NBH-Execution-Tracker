import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AgencyDashboardClient } from "@/components/agency/AgencyDashboardClient";

export const dynamic = "force-dynamic";

export default async function AgencyLinksPage() {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: {
      allocations: {
        include: {
          campaign: { include: { brand: true } },
          supervisorLinks: true,
          executorLinks: { include: { submissions: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!agency || agency.status !== "ACTIVE") redirect("/agency-login");

  return (
    <AgencyDashboardClient
      agencyName={agency.name}
      permissions={{
        canWorkWithBrands: agency.canWorkWithBrands,
        canSubAssignAgencies: agency.canSubAssignAgencies,
        canCreateFieldLinks: agency.canCreateFieldLinks,
      }}
      allocations={agency.allocations.map((a) => ({
        id: a.id,
        campaignName: a.campaign.name,
        brandName: a.campaign.brand?.name ?? agency.name,
        assetType: a.campaign.assetType,
        allocatedUnits: a.allocatedUnits,
        supervisors: a.supervisorLinks.map((s) => ({
          id: s.id,
          name: s.supervisorName,
          phone: s.phone,
          token: s.token,
          isActive: s.isActive,
          createdAt: s.createdAt.toISOString(),
        })),
        executors: a.executorLinks.map((e) => ({
          id: e.id,
          name: e.executorName,
          phone: e.executorPhone,
          token: e.token,
          targetUnits: e.targetUnits,
          uploads: e.submissions.length,
          isActive: e.isActive,
          createdAt: e.createdAt.toISOString(),
        })),
      }))}
    />
  );
}
