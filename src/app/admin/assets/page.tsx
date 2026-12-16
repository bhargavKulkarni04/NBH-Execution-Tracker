import React from "react";
import { prisma } from "@/lib/db";
import { AssetTypesClient } from "@/components/admin/AssetTypesClient";

export const dynamic = "force-dynamic";

export default async function AssetTypesPage() {
  const [assets, campaigns] = await Promise.all([
    prisma.assetType.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.campaign.findMany({ select: { assetType: true, totalTarget: true, brandId: true } }),
  ]);

  const formatted = assets.map((a) => {
    const matching = campaigns.filter((c) => c.assetType === a.name);
    const unitsGranted = matching.reduce((sum, c) => sum + c.totalTarget, 0);
    const brandsCount = new Set(matching.map((c) => c.brandId)).size;
    return {
      id: a.id,
      name: a.name,
      category: a.category,
      unitsGranted,
      brandsCount,
    };
  });

  return <AssetTypesClient assets={formatted} />;
}
