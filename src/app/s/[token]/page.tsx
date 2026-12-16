import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function SupervisorPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const sup = await prisma.supervisorLink.findUnique({
    where: { token },
    include: {
      allocation: {
        include: {
          campaign: { include: { brand: true } },
          agency: true,
        },
      },
      executorLinks: { include: { submissions: true } },
    },
  });

  if (!sup || !sup.isActive) notFound();

  return (
    <div className="min-h-screen bg-white p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-4">
        <img src="/images/nbh-logo.png" alt="NoBrokerHood" className="h-8 w-auto" />
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#FFF1F2] text-[#FD3752] border border-[#FECDD3]">
          Supervisor: {sup.supervisorName}
        </span>
      </div>

      <div>
        <h1 className="text-xl font-bold text-[#18181B]">{sup.allocation.campaign.name}</h1>
        <p className="text-xs text-[#52525B]">
          {sup.allocation.campaign.brand.name} · {sup.allocation.agency.name} · {sup.allocation.allocatedUnits} units
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E7] font-semibold text-sm">
          Your Team Executors ({sup.executorLinks.length})
        </div>
        <div className="divide-y divide-[#E4E4E7] text-xs">
          {sup.executorLinks.length === 0 ? (
            <p className="p-6 text-center text-[#52525B]">No executors assigned to you yet.</p>
          ) : (
            sup.executorLinks.map((ex) => (
              <div key={ex.id} className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-[#18181B]">{ex.executorName}</p>
                  <p className="text-[11px] font-mono-tabular text-[#52525B]">
                    {ex.executorPhone} · /e/{ex.token}
                  </p>
                </div>
                <span className="font-mono-tabular font-semibold text-[#15803D]">
                  {ex.submissions.length} / {ex.targetUnits} uploaded
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
