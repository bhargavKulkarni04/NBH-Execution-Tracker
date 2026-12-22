import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BrandLinksClient } from "@/components/brand/BrandLinksClient";

export const dynamic = "force-dynamic";

export default async function BrandLinksPage() {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;
  if (!brandId) redirect("/brand-login");

  const brand = await prisma.brand.findUnique({
    where: { id: brandId },
    include: {
      campaigns: {
        include: {
          allocations: {
            include: {
              supervisorLinks: true,
              executorLinks: { include: { submissions: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!brand || !brand.canCreateFieldLinks) redirect("/brand");

  const campaigns = brand.campaigns.map((c) => ({
    id: c.id,
    name: c.name,
    assetType: c.assetType,
    totalTarget: c.totalTarget,
    supervisors: c.allocations.flatMap((a) =>
      a.supervisorLinks.map((s) => ({
        id: s.id,
        name: s.supervisorName,
        phone: s.phone,
        token: s.token,
        isActive: s.isActive,
        createdAt: s.createdAt.toISOString(),
      }))
    ),
    executors: c.allocations.flatMap((a) =>
      a.executorLinks.map((e) => ({
        id: e.id,
        name: e.executorName,
        phone: e.executorPhone,
        token: e.token,
        targetUnits: e.targetUnits,
        uploads: e.submissions.length,
        isActive: e.isActive,
        createdAt: e.createdAt.toISOString(),
      }))
    ),
  }));

  return <BrandLinksClient campaigns={campaigns} />;
}
