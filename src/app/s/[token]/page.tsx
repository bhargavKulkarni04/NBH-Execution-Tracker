import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { SupervisorClient } from "@/components/supervisor/SupervisorClient";

export const dynamic = "force-dynamic";

export default async function SupervisorPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const sup = await prisma.supervisorLink.findUnique({
    where: { token },
    include: {
      allocation: {
        include: {
          campaign: { include: { brand: true } },
          agency: true,
        },
      },
      executorLinks: { include: { submissions: true }, orderBy: { createdAt: "desc" } },
    },
  });

  if (!sup || !sup.isActive) notFound();

  return (
    <SupervisorClient
      supervisorLinkId={sup.id}
      allocationId={sup.allocationId}
      supervisorName={sup.supervisorName}
      campaignName={sup.allocation.campaign.name}
      brandName={sup.allocation.campaign.brand?.name ?? sup.allocation.agency.name}
      agencyName={sup.allocation.agency.name}
      assetType={sup.allocation.campaign.assetType}
      allocatedUnits={sup.allocation.allocatedUnits}
      executors={sup.executorLinks.map((ex) => ({
        id: ex.id,
        name: ex.executorName,
        phone: ex.executorPhone,
        token: ex.token,
        targetUnits: ex.targetUnits,
        uploads: ex.submissions.length,
        approved: ex.submissions.filter(
          (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
        ).length,
        rejected: ex.submissions.filter((s) => s.status === "REJECTED").length,
        isActive: ex.isActive,
      }))}
    />
  );
}
