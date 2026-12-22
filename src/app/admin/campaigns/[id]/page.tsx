import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CampaignDetailClient } from "@/components/admin/CampaignDetailClient";

export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      brand: true,
      allocations: {
        include: {
          agency: true,
          supervisorLinks: true,
          executorLinks: { include: { submissions: true } },
        },
      },
      submissions: {
        include: {
          site: true,
          executorLink: {
            include: {
              allocation: { include: { agency: true } },
              supervisorLink: true,
            },
          },
        },
        orderBy: { capturedAt: "desc" },
      },
    },
  });

  if (!campaign) notFound();

  return (
    <CampaignDetailClient
      campaign={{
        id: campaign.id,
        name: campaign.name,
        brandName: campaign.brand?.name ?? "Agency Direct",
        assetType: campaign.assetType,
        trackingMode: campaign.trackingMode,
        totalTarget: campaign.totalTarget,
        startDate: campaign.startDate.toISOString(),
        endDate: campaign.endDate.toISOString(),
        referenceCreativeUrl: campaign.referenceCreativeUrl,
        geofenceRadius: campaign.geofenceRadius,
        requirePlateOcr: campaign.requirePlateOcr,
        status: campaign.status,
      }}
      allocations={campaign.allocations.map((a) => {
        const subs = a.executorLinks.flatMap((e) => e.submissions);
        return {
          id: a.id,
          agencyName: a.agency.name,
          allocatedUnits: a.allocatedUnits,
          submitted: subs.length,
          approved: subs.filter((s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED").length,
          rejected: subs.filter((s) => s.status === "REJECTED").length,
          supervisorsCount: a.supervisorLinks.length,
          executorsCount: a.executorLinks.length,
        };
      })}
      submissions={campaign.submissions.map((s) => ({
        id: s.id,
        imageUrl: s.imageUrl,
        siteName: s.site?.name ?? s.assetIdentifier ?? "Transit Unit",
        agencyName: s.executorLink.allocation.agency.name,
        supervisorName: s.executorLink.supervisorLink?.supervisorName ?? "Direct",
        executorName: s.executorLink.executorName,
        executorPhone: s.executorLink.executorPhone,
        gpsLat: s.gpsLat,
        gpsLng: s.gpsLng,
        distanceMeters: s.distanceMeters,
        aiScore: s.aiScore,
        flags: JSON.parse(s.aiFlags || "[]") as string[],
        status: s.status,
        capturedAt: s.capturedAt.toISOString(),
      }))}
    />
  );
}
