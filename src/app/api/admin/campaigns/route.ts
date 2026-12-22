import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const createCampaignSchema = z.object({
  name: z.string().min(2),
  brandId: z.string().min(1),
  assetType: z.string().min(2),
  trackingMode: z.enum(["FIXED", "MOVING"]),
  totalTarget: z.number().int().min(1),
  startDate: z.string(),
  endDate: z.string(),
  referenceCreativeUrl: z.string().url().optional().or(z.literal("")),
  geofenceRadius: z.number().int().min(50).max(20000),
  requirePlateOcr: z.boolean().default(false),
  agencyId: z.string().optional(),
});

const patchCampaignSchema = z.object({
  id: z.string(),
  status: z.enum(["ACTIVE", "PAUSED", "COMPLETED"]),
});

export async function POST(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const brand = await prisma.brand.findUnique({ where: { id: parsed.data.brandId } });
    if (!brand) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    const remaining = brand.totalCredits - brand.usedCredits;
    if (parsed.data.totalTarget > remaining) {
      return NextResponse.json(
        { error: `Insufficient credits. ${brand.name} has ${remaining} credits remaining.` },
        { status: 400 }
      );
    }

    const campaign = await prisma.campaign.create({
      data: {
        name: parsed.data.name,
        brandId: parsed.data.brandId,
        assetType: parsed.data.assetType,
        trackingMode: parsed.data.trackingMode,
        totalTarget: parsed.data.totalTarget,
        startDate: new Date(parsed.data.startDate),
        endDate: new Date(parsed.data.endDate),
        referenceCreativeUrl: parsed.data.referenceCreativeUrl || "",
        geofenceRadius: parsed.data.geofenceRadius,
        requirePlateOcr: parsed.data.requirePlateOcr,
        createdBy: "Super Admin (NBH)",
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
        reason: `Campaign Created: ${campaign.name}`,
        actor: "Super Admin (NBH)",
      },
    });

    if (parsed.data.agencyId) {
      await prisma.agencyAllocation.create({
        data: {
          campaignId: campaign.id,
          agencyId: parsed.data.agencyId,
          allocatedUnits: parsed.data.totalTarget,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "CREATE_CAMPAIGN",
        entityType: "Campaign",
        entityId: campaign.id,
        details: `Created campaign "${campaign.name}" for ${brand.name} (${campaign.totalTarget} units)`,
      },
    });

    return NextResponse.json(campaign, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = patchCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const updated = await prisma.campaign.update({
      where: { id: parsed.data.id },
      data: { status: parsed.data.status },
    });

    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "UPDATE_CAMPAIGN_STATUS",
        entityType: "Campaign",
        entityId: updated.id,
        details: `Set campaign "${updated.name}" status to ${updated.status}`,
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to update campaign" }, { status: 500 });
  }
}
