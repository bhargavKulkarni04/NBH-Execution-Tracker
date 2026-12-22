import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";

const schema = z.object({
  name: z.string().min(2),
  contactName: z.string().min(2),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(6),
  loginPassword: z.string().min(4),
});

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const agencyId = cookieStore.get("nbh_agency_id")?.value;
    if (!agencyId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency || !agency.canWorkWithBrands) {
      return NextResponse.json(
        { error: "Super Admin has not enabled Brand onboarding for your Agency." },
        { status: 403 }
      );
    }
    if (agency.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const brand = await prisma.brand.create({
      data: {
        name: parsed.data.name,
        contactName: parsed.data.contactName,
        contactEmail: parsed.data.contactEmail,
        contactPhone: parsed.data.contactPhone,
        loginId: parsed.data.contactEmail,
        loginPassword: parsed.data.loginPassword,
        planName: `Via ${agency.name}`,
        totalCredits: 0,
        canAssignAgencies: false,
        canCreateFieldLinks: false,
      },
    });

    await prisma.auditLog.create({
      data: {
        actor: `${agency.name} (Agency)`,
        action: "ONBOARD_BRAND",
        entityType: "Brand",
        entityId: brand.id,
        details: `Agency onboarded view-only client Brand: ${brand.name}`,
      },
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to onboard brand" }, { status: 500 });
  }
}
