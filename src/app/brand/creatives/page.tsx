import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CreativesClient } from "@/components/brand/CreativesClient";

export const dynamic = "force-dynamic";

export default async function BrandCreativesPage() {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;
  if (!brandId) redirect("/brand-login");

  const brand = await prisma.brand.findUnique({
    where: { id: brandId },
    include: {
      campaigns: {
        include: { creativeCodes: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!brand) redirect("/brand/login");

  return (
    <CreativesClient
      brandName={brand.name}
      campaigns={brand.campaigns.map((c) => ({
        id: c.id,
        name: c.name,
        assetType: c.assetType,
        totalTarget: c.totalTarget,
        issuedCount: c.creativeCodes.length,
        recentCodes: c.creativeCodes.slice(-10).map((cc) => cc.code),
      }))}
    />
  );
}
