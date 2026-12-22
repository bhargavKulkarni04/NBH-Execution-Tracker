import React from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BrandCampaignDetailClient } from "@/components/brand/BrandCampaignDetailClient";

export const dynamic = "force-dynamic";

export default async function BrandCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;
  if (!brandId) redirect("/brand-login");

  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      allocations: {
        include: {
          agency: true,
          supervisorLinks: true,
          executorLinks: { include: { submissions: true } },
        },
      },
      creativeCodes: { orderBy: { createdAt: "desc" } },
      submissions: {
        include: {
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

  if (!campaign || campaign.brandId !== brandId) {
    notFound();
  }

  return (
    <BrandCampaignDetailClient
      campaign={{
        id: campaign.id,
        name: campaign.name,
        assetType: campaign.assetType,
        trackingMode: campaign.trackingMode,
        totalTarget: campaign.totalTarget,
        startDate: campaign.startDate.toISOString(),
        endDate: campaign.endDate.toISOString(),
        status: campaign.status,
      }}
      allocations={campaign.allocations.map((a) => {
        const subs = a.executorLinks.flatMap((e) => e.submissions);
        return {
          id: a.id,
          agencyName: a.agency.name,
          pocName: a.agency.pocName,
          allocatedUnits: a.allocatedUnits,
          submitted: subs.length,
          approved: subs.filter(
            (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
          ).length,
          rejected: subs.filter((s) => s.status === "REJECTED").length,
        };
      })}
      codes={campaign.creativeCodes.map((cc) => ({
        id: cc.id,
        code: cc.code,
        status: cc.status,
        createdAt: cc.createdAt.toISOString(),
      }))}
      submissions={campaign.submissions.map((s) => ({
        id: s.id,
        imageUrl: s.imageUrl,
        unitLabel: s.assetIdentifier ?? "OOH Unit",
        agencyName: s.executorLink.allocation.agency.name,
        executorName: s.executorLink.executorName,
        gpsLat: s.gpsLat,
        gpsLng: s.gpsLng,
        aiScore: s.aiScore,
        flags: JSON.parse(s.aiFlags || "[]") as string[],
        rejectionReason: s.rejectionReason,
        status: s.status,
        capturedAt: s.capturedAt.toISOString(),
      }))}
    />
  );
}
