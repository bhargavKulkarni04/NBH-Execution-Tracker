import React from "react";
import { prisma } from "@/lib/db";
import { SitesClient } from "@/components/admin/SitesClient";

export const dynamic = "force-dynamic";

export default async function SitesPage() {
  const sites = await prisma.site.findMany({
    include: { submissions: true },
    orderBy: { createdAt: "desc" },
  });

  const formatted = sites.map((s) => ({
    id: s.id,
    name: s.name,
    address: s.address,
    city: s.city,
    zone: s.zone,
    lat: s.lat,
    lng: s.lng,
    geofenceRadius: s.geofenceRadius,
    executionsCount: s.submissions.length,
  }));

  return <SitesClient sites={formatted} />;
}
