import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BrandShell } from "@/components/brand/BrandShell";

export const dynamic = "force-dynamic";

export default async function BrandLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const brandId = cookieStore.get("nbh_brand_id")?.value;

  if (!brandId) {
    redirect("/brand-login");
  }

  const brand = await prisma.brand.findUnique({ where: { id: brandId } });
  if (!brand || brand.status !== "ACTIVE") {
    redirect("/brand-login");
  }

  return (
    <BrandShell
      brandName={brand.name}
      contactEmail={brand.contactEmail}
      remainingCredits={Math.max(0, brand.totalCredits - brand.usedCredits)}
      canAssignAgencies={brand.canAssignAgencies}
      canCreateFieldLinks={brand.canCreateFieldLinks}
      accessLevel={brand.accessLevel}
    >
      {children}
    </BrandShell>
  );
}
