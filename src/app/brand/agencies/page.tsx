import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BrandAgenciesClient } from "@/components/brand/BrandAgenciesClient";

export const dynamic = "force-dynamic";

export default async function BrandAgenciesPage() {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;
  if (!brandId) redirect("/brand-login");

  const brand = await prisma.brand.findUnique({
    where: { id: brandId },
    include: {
      campaigns: {
        include: {
          allocations: { include: { agency: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!brand) redirect("/brand/login");

  const campaigns = brand.campaigns.map((c) => {
    const allocated = c.allocations.reduce((s, a) => s + a.allocatedUnits, 0);
    return {
      id: c.id,
      name: c.name,
      assetType: c.assetType,
      totalTarget: c.totalTarget,
      remainingToAssign: Math.max(0, c.totalTarget - allocated),
    };
  });

  const assignments = brand.campaigns.flatMap((c) =>
    c.allocations.map((a) => ({
      id: a.id,
      campaignName: c.name,
      assetType: c.assetType,
      agencyName: a.agency.name,
      pocName: a.agency.pocName,
      pocPhone: a.agency.pocPhone,
      city: a.agency.city,
      allocatedUnits: a.allocatedUnits,
      status: a.status,
    }))
  );

  return (
    <BrandAgenciesClient
      brandName={brand.name}
      campaigns={campaigns}
      assignments={assignments}
    />
  );
}
