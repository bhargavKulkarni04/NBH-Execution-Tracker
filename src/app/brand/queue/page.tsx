import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { QueueClient } from "@/components/admin/QueueClient";

export const dynamic = "force-dynamic";

export default async function BrandQueuePage() {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;
  if (!brandId) redirect("/brand-login");

  const brand = await prisma.brand.findUnique({ where: { id: brandId } });
  if (!brand) redirect("/brand-login");

  const submissions = await prisma.submission.findMany({
    where: { campaign: { brandId } },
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
    brandName: s.campaign.brand?.name ?? brand.name,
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

  return (
    <QueueClient
      submissions={formatted}
      readOnly={brand.accessLevel === "VIEW_ONLY"}
      reviewApiPath="/api/brand/submissions"
    />
  );
}
