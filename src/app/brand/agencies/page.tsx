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

  const [brand, existingAgencies] = await Promise.all([
    prisma.brand.findUnique({
      where: { id: brandId },
      include: {
        campaigns: {
          include: {
            allocations: { include: { agency: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.agency.findMany({
      where: {
        status: "ACTIVE",
        allocations: { some: { campaign: { brandId } } },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, pocName: true, pocPhone: true, pocEmail: true, city: true },
    }),
  ]);

  if (!brand) redirect("/brand-login");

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
      campaignId: c.id,
      campaignName: c.name,
      assetType: c.assetType,
      agencyId: a.agency.id,
      agencyName: a.agency.name,
      pocName: a.agency.pocName,
      pocPhone: a.agency.pocPhone,
      pocEmail: a.agency.loginId || a.agency.pocEmail,
      loginPassword: a.agency.loginPassword,
      city: a.agency.city,
      allocatedUnits: a.allocatedUnits,
      status: a.status,
    }))
  );

  return (
    <BrandAgenciesClient
      brandName={brand.name}
      campaigns={campaigns}
      existingAgencies={existingAgencies}
      assignments={assignments}
    />
  );
}
