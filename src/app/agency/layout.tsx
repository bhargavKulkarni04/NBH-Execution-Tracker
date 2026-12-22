import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AgencyShell } from "@/components/agency/AgencyShell";

export const dynamic = "force-dynamic";

export default async function AgencyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const agencyId = cookieStore.get("nbh_agency_id")?.value;
  if (!agencyId) redirect("/agency-login");

  const [agency, allocAgg] = await Promise.all([
    prisma.agency.findUnique({ where: { id: agencyId } }),
    prisma.agencyAllocation.aggregate({
      where: { agencyId },
      _sum: { allocatedUnits: true },
    }),
  ]);
  if (!agency || agency.status !== "ACTIVE") redirect("/agency-login");

  const allocatedTotal = allocAgg._sum.allocatedUnits ?? 0;
  const effectiveCredits =
    agency.totalCredits > 0
      ? Math.max(0, agency.totalCredits - agency.usedCredits)
      : allocatedTotal;

  return (
    <AgencyShell
      agencyName={agency.name}
      pocEmail={agency.pocEmail}
      remainingCredits={effectiveCredits}
      canWorkWithBrands={agency.canWorkWithBrands}
      canSubAssignAgencies={agency.canSubAssignAgencies}
      canCreateFieldLinks={agency.canCreateFieldLinks}
      accessLevel={agency.accessLevel}
    >
      {children}
    </AgencyShell>
  );
}
