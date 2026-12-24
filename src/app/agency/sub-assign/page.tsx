import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AgencySubAssignClient } from "@/components/agency/AgencySubAssignClient";

export const dynamic = "force-dynamic";

export default async function AgencySubAssignPage() {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: {
      allocations: {
        include: {
          campaign: {
            include: {
              brand: true,
              allocations: { include: { agency: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!agency || agency.status !== "ACTIVE") redirect("/agency-login");
  if (!agency.canSubAssignAgencies) redirect("/agency");

  // Only show partner agencies already linked to this agency's campaigns (no global agency leak)
  const partnerMap = new Map<string, { id: string; name: string; city: string }>();
  for (const a of agency.allocations) {
    for (const other of a.campaign.allocations) {
      if (other.agencyId !== agencyId && other.agency.status === "ACTIVE") {
        partnerMap.set(other.agency.id, {
          id: other.agency.id,
          name: other.agency.name,
          city: other.agency.city,
        });
      }
    }
  }
  const otherAgencies = Array.from(partnerMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  return (
    <AgencySubAssignClient
      isViewOnly={agency.accessLevel === "VIEW_ONLY"}
      allocations={agency.allocations.map((a) => ({
        id: a.id,
        campaignId: a.campaignId,
        campaignName: a.campaign.name,
        brandName: a.campaign.brand?.name ?? agency.name,
        assetType: a.campaign.assetType,
        allocatedUnits: a.allocatedUnits,
        otherAgencies: a.campaign.allocations
          .filter((other) => other.agencyId !== agencyId)
          .map((other) => ({
            id: other.id,
            agencyName: other.agency.name,
            city: other.agency.city,
            pocPhone: other.agency.pocPhone,
            units: other.allocatedUnits,
          })),
      }))}
      existingAgencies={otherAgencies.map((o) => ({
        id: o.id,
        name: o.name,
        city: o.city,
      }))}
    />
  );
}
