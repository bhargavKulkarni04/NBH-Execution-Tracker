import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AgencyBrandsClient } from "@/components/agency/AgencyBrandsClient";

export const dynamic = "force-dynamic";

export default async function AgencyBrandsPage() {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency || !agency.canWorkWithBrands) redirect("/agency");

  const brands = await prisma.brand.findMany({
    where: { planName: `Via ${agency.name}` },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AgencyBrandsClient
      agencyName={agency.name}
      brands={brands.map((b) => ({
        id: b.id,
        name: b.name,
        contactName: b.contactName,
        contactEmail: b.contactEmail,
        contactPhone: b.contactPhone,
        loginId: b.loginId,
        loginPassword: b.loginPassword,
        status: b.status,
      }))}
    />
  );
}
