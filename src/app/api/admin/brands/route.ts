import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const createBrandSchema = z.object({
  name: z.string().min(2),
  contactName: z.string().min(2),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(6),
  planName: z.string().min(2),
  loginId: z.string().min(3),
  loginPassword: z.string().min(4),
  totalCredits: z.number().int().min(1),
  allowedModes: z.enum(["FIXED", "MOVING", "BOTH"]),
  // Combined Campaign / Asset Grant fields
  grantCampaign: z.boolean().optional(),
  campaignName: z.string().optional(),
  assetType: z.string().optional(),
  trackingMode: z.enum(["FIXED", "MOVING"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  geofenceRadius: z.number().int().optional(),
  requirePlateOcr: z.boolean().optional(),
  referenceCreativeUrl: z.string().optional(),
  agencyId: z.string().optional(),
});

const patchBrandSchema = z.object({
  id: z.string(),
  action: z.enum(["TOPUP", "TOGGLE_STATUS", "EDIT"]),
  delta: z.number().int().optional(),
  reason: z.string().optional(),
  name: z.string().optional(),
  contactName: z.string().optional(),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  planName: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createBrandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;

    const brand = await prisma.brand.create({
      data: {
        name: d.name,
        contactName: d.contactName,
        contactEmail: d.contactEmail,
        contactPhone: d.contactPhone,
        planName: d.planName,
        loginId: d.loginId,
        loginPassword: d.loginPassword,
        totalCredits: d.totalCredits,
        usedCredits: d.grantCampaign ? d.totalCredits : 0,
        allowedModes: d.allowedModes,
        planExpiresAt: d.endDate
          ? new Date(d.endDate)
          : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.creditLedger.create({
      data: {
        brandId: brand.id,
        delta: d.totalCredits,
        reason: `${d.planName} Plan Activated`,
        actor: "Super Admin (NBH)",
      },
    });

    if (d.grantCampaign && d.campaignName && d.assetType) {
      const campaign = await prisma.campaign.create({
        data: {
          name: d.campaignName,
          brandId: brand.id,
          assetType: d.assetType,
          trackingMode: d.trackingMode ?? "MOVING",
          totalTarget: d.totalCredits,
          startDate: d.startDate ? new Date(d.startDate) : new Date(),
          endDate: d.endDate
            ? new Date(d.endDate)
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          referenceCreativeUrl: d.referenceCreativeUrl || "",
          geofenceRadius: d.geofenceRadius ?? 150,
          requirePlateOcr: d.requirePlateOcr ?? true,
          createdBy: "Super Admin (NBH)",
        },
      });

      await prisma.creditLedger.create({
        data: {
          brandId: brand.id,
          delta: -d.totalCredits,
          reason: `Granted Campaign: ${campaign.name} (${d.assetType})`,
          actor: "Super Admin (NBH)",
        },
      });

      if (d.agencyId) {
        await prisma.agencyAllocation.create({
          data: {
            campaignId: campaign.id,
            agencyId: d.agencyId,
            allocatedUnits: d.totalCredits,
          },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "ONBOARD_BRAND",
        entityType: "Brand",
        entityId: brand.id,
        details: `Onboarded ${brand.name} (${brand.planName}, ${brand.totalCredits} units)`,
      },
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create brand" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = patchBrandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const existing = await prisma.brand.findUnique({ where: { id: parsed.data.id } });
    if (!existing) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    if (parsed.data.action === "TOPUP") {
      const delta = parsed.data.delta ?? 0;
      if (delta <= 0) {
        return NextResponse.json({ error: "Top-up credits must be positive" }, { status: 400 });
      }
      const updated = await prisma.brand.update({
        where: { id: existing.id },
        data: { totalCredits: existing.totalCredits + delta },
      });
      await prisma.creditLedger.create({
        data: {
          brandId: existing.id,
          delta,
          reason: parsed.data.reason || "Credit Top-Up by Super Admin",
          actor: "Super Admin (NBH)",
        },
      });
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "TOPUP_CREDITS",
          entityType: "Brand",
          entityId: existing.id,
          details: `Added +${delta} credits to ${existing.name}`,
        },
      });
      return NextResponse.json(updated);
    }

    if (parsed.data.action === "EDIT") {
      const updated = await prisma.brand.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name ?? existing.name,
          contactName: parsed.data.contactName ?? existing.contactName,
          contactEmail: parsed.data.contactEmail ?? existing.contactEmail,
          contactPhone: parsed.data.contactPhone ?? existing.contactPhone,
          planName: parsed.data.planName ?? existing.planName,
        },
      });
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "EDIT_BRAND",
          entityType: "Brand",
          entityId: existing.id,
          details: `Updated details for ${updated.name}`,
        },
      });
      return NextResponse.json(updated);
    }

    const nextStatus = existing.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const updated = await prisma.brand.update({
      where: { id: existing.id },
      data: { status: nextStatus },
    });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: nextStatus === "ACTIVE" ? "ACTIVATE_BRAND" : "SUSPEND_BRAND",
        entityType: "Brand",
        entityId: existing.id,
        details: `${nextStatus === "ACTIVE" ? "Activated" : "Suspended"} ${existing.name}`,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to update brand" }, { status: 500 });
  }
}
