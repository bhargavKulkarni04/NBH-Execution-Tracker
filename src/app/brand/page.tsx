import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BrandOverviewClient } from "@/components/brand/BrandOverviewClient";

export const dynamic = "force-dynamic";

export default async function BrandOverviewPage() {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;
  if (!brandId) redirect("/brand-login");

  const brand = await prisma.brand.findUnique({
    where: { id: brandId },
    include: {
      campaigns: {
        include: {
          allocations: { include: { agency: true } },
          creativeCodes: true,
          submissions: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!brand) redirect("/brand-login");

  const totalCodesIssued = brand.campaigns.reduce(
    (sum, c) => sum + c.creativeCodes.length,
    0
  );
  const totalVerified = brand.campaigns.reduce(
    (sum, c) =>
      sum +
      c.submissions.filter(
        (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
      ).length,
    0
  );

  return (
    <BrandOverviewClient
      brandName={brand.name}
      planName={brand.planName}
      totalCredits={brand.totalCredits}
      totalCodesIssued={totalCodesIssued}
      totalVerified={totalVerified}
      campaigns={brand.campaigns.map((c) => ({
        id: c.id,
        name: c.name,
        assetType: c.assetType,
        totalTarget: c.totalTarget,
        codesIssued: c.creativeCodes.length,
        agencies: c.allocations.map((a) => ({
          id: a.agency.id,
          name: a.agency.name,
          units: a.allocatedUnits,
        })),
        startDate: c.startDate.toISOString(),
        endDate: c.endDate.toISOString(),
        status: c.status,
      }))}
    />
  );
}
