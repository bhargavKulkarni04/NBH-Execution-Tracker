import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";

const schema = z.object({
  name: z.string().min(2),
  assetType: z.string().min(2),
  trackingMode: z.enum(["FIXED", "MOVING"]),
  totalTarget: z.number().int().min(1),
  startDate: z.string(),
  endDate: z.string(),
  geofenceRadius: z.number().int().min(50).max(20000).default(150),
  requirePlateOcr: z.boolean().default(true),
});

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const brand = await prisma.brand.findUnique({ where: { id: brandId } });
    if (!brand || brand.status !== "ACTIVE") {
      return NextResponse.json({ error: "Brand not active" }, { status: 403 });
    }

    const remaining = brand.totalCredits - brand.usedCredits;
    if (parsed.data.totalTarget > remaining) {
      return NextResponse.json(
        { error: `Insufficient credits. You only have ${remaining} credits available.` },
        { status: 400 }
      );
    }

    const campaign = await prisma.campaign.create({
      data: {
        name: parsed.data.name,
        brandId: brand.id,
        assetType: parsed.data.assetType,
        trackingMode: parsed.data.trackingMode,
        totalTarget: parsed.data.totalTarget,
        startDate: new Date(parsed.data.startDate),
        endDate: new Date(parsed.data.endDate),
        referenceCreativeUrl: "",
        geofenceRadius: parsed.data.geofenceRadius,
        requirePlateOcr: parsed.data.requirePlateOcr,
        createdBy: `${brand.name} (Brand)`,
      },
    });

    await prisma.brand.update({
      where: { id: brand.id },
      data: { usedCredits: brand.usedCredits + parsed.data.totalTarget },
    });

    await prisma.creditLedger.create({
      data: {
        brandId: brand.id,
        delta: -parsed.data.totalTarget,
        reason: `Campaign Created: ${campaign.name} (${campaign.assetType})`,
        actor: `${brand.name} (Brand)`,
      },
    });

    await prisma.auditLog.create({
      data: {
        actor: `${brand.name} (Brand)`,
        action: "CREATE_CAMPAIGN",
        entityType: "Campaign",
        entityId: campaign.id,
        details: `Created "${campaign.name}" using ${campaign.totalTarget} credits (${campaign.assetType})`,
      },
    });

    return NextResponse.json(campaign, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
