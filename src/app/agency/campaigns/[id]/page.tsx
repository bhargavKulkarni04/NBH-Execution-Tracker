import React from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AgencyCampaignDetailClient } from "@/components/agency/AgencyCampaignDetailClient";

export const dynamic = "force-dynamic";

export default async function AgencyCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const { id } = await params;

  const allocation = await prisma.agencyAllocation.findFirst({
    where: { campaignId: id, agencyId },
    include: {
      campaign: {
        include: {
          brand: true,
          creativeCodes: { orderBy: { createdAt: "desc" } },
        },
      },
      supervisorLinks: true,
      executorLinks: {
        include: { submissions: { orderBy: { capturedAt: "desc" } } },
      },
    },
  });

  if (!allocation) notFound();

  const allSubs = allocation.executorLinks.flatMap((el) =>
    el.submissions.map((s) => ({
      id: s.id,
      imageUrl: s.imageUrl,
      unitLabel: s.assetIdentifier ?? "OOH Unit",
      executorName: el.executorName,
      executorPhone: el.executorPhone,
      gpsLat: s.gpsLat,
      gpsLng: s.gpsLng,
      aiScore: s.aiScore,
      flags: JSON.parse(s.aiFlags || "[]") as string[],
      rejectionReason: s.rejectionReason,
      status: s.status,
      capturedAt: s.capturedAt.toISOString(),
    }))
  );

  return (
    <AgencyCampaignDetailClient
      campaign={{
        id: allocation.campaign.id,
        name: allocation.campaign.name,
        brandName: allocation.campaign.brand?.name ?? "Agency Direct",
        assetType: allocation.campaign.assetType,
        allocatedUnits: allocation.allocatedUnits,
        startDate: allocation.campaign.startDate.toISOString(),
        endDate: allocation.campaign.endDate.toISOString(),
        status: allocation.campaign.status,
      }}
      executors={allocation.executorLinks.map((el) => ({
        id: el.id,
        name: el.executorName,
        phone: el.executorPhone,
        token: el.token,
        targetUnits: el.targetUnits,
        submitted: el.submissions.length,
        approved: el.submissions.filter(
          (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
        ).length,
        rejected: el.submissions.filter((s) => s.status === "REJECTED").length,
        isActive: el.isActive,
      }))}
      codes={allocation.campaign.creativeCodes.map((cc) => ({
        id: cc.id,
        code: cc.code,
        status: cc.status,
        createdAt: cc.createdAt.toISOString(),
      }))}
      submissions={allSubs}
    />
  );
}
