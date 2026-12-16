import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  if (cookieStore.get("nbh_admin_session")?.value !== "authenticated") {
    redirect("/");
  }

  const flaggedCount = await prisma.submission.count({
    where: { status: "FLAGGED" },
  });

  return <AdminShell flaggedCount={flaggedCount}>{children}</AdminShell>;
}
