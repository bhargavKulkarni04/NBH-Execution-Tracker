import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CreativesClient } from "@/components/brand/CreativesClient";

export const dynamic = "force-dynamic";

export default async function AgencyCreativesPage() {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: {
      allocations: {
        include: {
          campaign: { include: { creativeCodes: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!agency) redirect("/agency-login");

  return (
    <CreativesClient
      brandName={agency.name}
      campaigns={agency.allocations.map((a) => ({
        id: a.campaign.id,
        name: a.campaign.name,
        assetType: a.campaign.assetType,
        totalTarget: a.campaign.totalTarget,
        issuedCount: a.campaign.creativeCodes.length,
        recentCodes: a.campaign.creativeCodes.slice(-10).map((cc) => cc.code),
      }))}
    />
  );
}
