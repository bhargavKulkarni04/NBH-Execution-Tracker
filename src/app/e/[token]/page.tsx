import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ExecutorCameraClient } from "@/components/executor/ExecutorCameraClient";

export const dynamic = "force-dynamic";

export default async function ExecutorPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const exec = await prisma.executorLink.findUnique({
    where: { token },
    include: {
      allocation: {
        include: {
          campaign: { include: { brand: true } },
        },
      },
      submissions: true,
    },
  });

  if (!exec || !exec.isActive) notFound();

  return (
    <ExecutorCameraClient
      token={exec.token}
      executorName={exec.executorName}
      campaignName={exec.allocation.campaign.name}
      brandName={exec.allocation.campaign.brand.name}
      assetType={exec.allocation.campaign.assetType}
      targetUnits={exec.targetUnits}
      uploadedCount={exec.submissions.length}
    />
  );
}
