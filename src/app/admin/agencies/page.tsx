import React from "react";
import { prisma } from "@/lib/db";
import { AgenciesClient } from "@/components/admin/AgenciesClient";

export const dynamic = "force-dynamic";

export default async function AgenciesPage() {
  const agencies = await prisma.agency.findMany({
    include: {
      allocations: {
        include: {
          campaign: true,
          supervisorLinks: true,
          executorLinks: { include: { submissions: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formatted = agencies.map((a) => {
    const allSubs = a.allocations.flatMap((al) =>
      al.executorLinks.flatMap((el) => el.submissions)
    );
    const totalSubs = allSubs.length;
    const approvedSubs = allSubs.filter(
      (s) => s.status === "APPROVED" || s.status === "AUTO_APPROVED"
    ).length;
    const rejectedSubs = allSubs.filter((s) => s.status === "REJECTED").length;
    const approvalRate = totalSubs ? Math.round((approvedSubs / totalSubs) * 100) : 100;
    const rejectionRate = totalSubs ? Math.round((rejectedSubs / totalSubs) * 100) : 0;

    const supervisorLinks = a.allocations.flatMap((al) =>
      al.supervisorLinks.map((sl) => ({
        id: sl.id,
        name: sl.supervisorName,
        phone: sl.phone,
        token: sl.token,
        campaignName: al.campaign.name,
        isActive: sl.isActive,
      }))
    );

    const executorLinks = a.allocations.flatMap((al) =>
      al.executorLinks.map((el) => ({
        id: el.id,
        name: el.executorName,
        phone: el.executorPhone,
        token: el.token,
        campaignName: al.campaign.name,
        submissionsCount: el.submissions.length,
        isActive: el.isActive,
      }))
    );

    return {
      id: a.id,
      name: a.name,
      pocName: a.pocName,
      pocPhone: a.pocPhone,
      pocEmail: a.pocEmail,
      city: a.city,
      status: a.status,
      activeCampaigns: a.allocations.length,
      totalSubs,
      approvalRate,
      rejectionRate,
      supervisorLinks,
      executorLinks,
    };
  });

  return <AgenciesClient agencies={formatted} />;
}
