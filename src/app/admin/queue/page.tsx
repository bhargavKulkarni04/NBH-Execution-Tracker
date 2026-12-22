import React from "react";
import { prisma } from "@/lib/db";
import { QueueClient } from "@/components/admin/QueueClient";

export const dynamic = "force-dynamic";

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>;
}) {
  const sp = await searchParams;

  const submissions = await prisma.submission.findMany({
    include: {
      campaign: { include: { brand: true } },
      site: true,
      executorLink: {
        include: {
          allocation: { include: { agency: true } },
          supervisorLink: true,
        },
      },
    },
    orderBy: { capturedAt: "desc" },
  });

  const formatted = submissions.map((s) => ({
    id: s.id,
    campaignId: s.campaignId,
    campaignName: s.campaign.name,
    brandName: s.campaign.brand?.name ?? "Agency Direct",
    assetType: s.campaign.assetType,
    referenceCreativeUrl: s.campaign.referenceCreativeUrl,
    agencyName: s.executorLink.allocation.agency.name,
    supervisorName: s.executorLink.supervisorLink?.supervisorName ?? "Direct",
    executorName: s.executorLink.executorName,
    executorPhone: s.executorLink.executorPhone,
    siteName: s.site?.name ?? s.assetIdentifier ?? "Transit Unit",
    imageUrl: s.imageUrl,
    duplicateMatchUrl: s.duplicateMatchUrl,
    phash: s.phash,
    gpsLat: s.gpsLat,
    gpsLng: s.gpsLng,
    gpsAccuracy: s.gpsAccuracy,
    distanceMeters: s.distanceMeters,
    aiScore: s.aiScore,
    aiFlags: JSON.parse(s.aiFlags || "[]") as string[],
    status: s.status,
    rejectionReason: s.rejectionReason,
    capturedAt: s.capturedAt.toISOString(),
  }));

  return <QueueClient submissions={formatted} initialFocusId={sp.focus} />;
}
