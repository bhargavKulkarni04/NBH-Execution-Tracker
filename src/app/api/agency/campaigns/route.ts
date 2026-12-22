import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";

const schema = z.object({
  name: z.string().min(2),
  brandId: z.string().min(1),
  assetType: z.string().optional(),
  trackingMode: z.enum(["FIXED", "MOVING"]).default("MOVING"),
  totalTarget: z.number().int().min(1).optional(),
  assetGrants: z
    .array(z.object({ assetType: z.string().min(1), credits: z.number().int().min(1) }))
    .optional(),
  startDate: z.string(),
  endDate: z.string(),
});

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const agencyId = cookieStore.get("nbh_agency_id")?.value;
    if (!agencyId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency || agency.status !== "ACTIVE") {
      return NextResponse.json({ error: "Agency not active" }, { status: 403 });
    }
    if (agency.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const grants =
      parsed.data.assetGrants && parsed.data.assetGrants.length > 0
        ? parsed.data.assetGrants
        : [{ assetType: parsed.data.assetType || "Auto hood", credits: parsed.data.totalTarget || 1 }];

    const totalNeeded = grants.reduce((s, g) => s + g.credits, 0);
    const remaining = agency.totalCredits - agency.usedCredits;
    if (totalNeeded > remaining) {
      return NextResponse.json(
        { error: `Insufficient credits. You only have ${remaining} credits available.` },
        { status: 400 }
      );
    }

    const createdCampaigns = [];
    for (const g of grants) {
      const campaign = await prisma.campaign.create({
        data: {
          name: grants.length > 1 ? `${parsed.data.name} — ${g.assetType}` : parsed.data.name,
          brandId: parsed.data.brandId,
          assetType: g.assetType,
          trackingMode: parsed.data.trackingMode,
          totalTarget: g.credits,
          startDate: new Date(parsed.data.startDate),
          endDate: new Date(parsed.data.endDate),
          referenceCreativeUrl: "",
          createdBy: `${agency.name} (Agency)`,
        },
      });

      await prisma.agencyAllocation.create({
        data: {
          campaignId: campaign.id,
          agencyId: agency.id,
          allocatedUnits: g.credits,
        },
      });
      createdCampaigns.push(campaign);
    }

    await prisma.agency.update({
      where: { id: agency.id },
      data: { usedCredits: agency.usedCredits + totalNeeded },
    });

    await prisma.auditLog.create({
      data: {
        actor: `${agency.name} (Agency)`,
        action: "CREATE_CAMPAIGN",
        entityType: "Campaign",
        entityId: createdCampaigns[0]?.id ?? "",
        details: `Created ${createdCampaigns.length} campaign(s) for "${parsed.data.name}" using ${totalNeeded} agency credits`,
      },
    });

    return NextResponse.json({ campaigns: createdCampaigns }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}

const assignBrandSchema = z.object({
  campaignId: z.string().min(1),
  brandId: z.string().optional(),
  newBrand: z
    .object({
      name: z.string().min(2),
      contactName: z.string().min(2),
      contactEmail: z.string().email(),
      contactPhone: z.string().min(6),
      loginPassword: z.string().min(4),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  try {
    const cookieStore = await cookies();
    const agencyId = cookieStore.get("nbh_agency_id")?.value;
    if (!agencyId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency || agency.status !== "ACTIVE") {
      return NextResponse.json({ error: "Agency not active" }, { status: 403 });
    }
    if (!agency.canWorkWithBrands) {
      return NextResponse.json(
        { error: "Super Admin has not enabled Brand onboarding for this Agency." },
        { status: 403 }
      );
    }
    if (agency.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = assignBrandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { campaignId, brandId, newBrand } = parsed.data;
    const alloc = await prisma.agencyAllocation.findFirst({
      where: { campaignId, agencyId },
      include: { campaign: true },
    });
    if (!alloc) {
      return NextResponse.json({ error: "Campaign not assigned to this Agency" }, { status: 404 });
    }
    if (alloc.campaign.brandId) {
      return NextResponse.json(
        { error: "This campaign already belongs to a Brand and is locked for Agency reassignment." },
        { status: 403 }
      );
    }

    let resolvedBrand = brandId
      ? await prisma.brand.findUnique({ where: { id: brandId } })
      : null;

    if (!resolvedBrand && newBrand) {
      resolvedBrand = await prisma.brand.create({
        data: {
          name: newBrand.name,
          contactName: newBrand.contactName,
          contactEmail: newBrand.contactEmail,
          contactPhone: newBrand.contactPhone,
          loginId: newBrand.contactEmail,
          loginPassword: newBrand.loginPassword,
          planName: `Via ${agency.name}`,
          totalCredits: alloc.allocatedUnits,
          usedCredits: alloc.allocatedUnits,
          canAssignAgencies: false,
          canCreateFieldLinks: false,
          accessLevel: "VIEW_ONLY",
        },
      });
    }

    if (!resolvedBrand) {
      return NextResponse.json({ error: "Please select or create a Client Brand" }, { status: 400 });
    }

    await prisma.campaign.update({
      where: { id: campaignId },
      data: { brandId: resolvedBrand.id },
    });

    await prisma.auditLog.create({
      data: {
        actor: `${agency.name} (Agency)`,
        action: "ASSIGN_CAMPAIGN_BRAND",
        entityType: "Campaign",
        entityId: campaignId,
        details: `Assigned "${alloc.campaign.name}" (${alloc.allocatedUnits} ${alloc.campaign.assetType}) to view-only Brand ${resolvedBrand.name}`,
      },
    });

    return NextResponse.json({
      ok: true,
      brand: {
        id: resolvedBrand.id,
        name: resolvedBrand.name,
        contactName: resolvedBrand.contactName,
        contactPhone: resolvedBrand.contactPhone,
        loginId: resolvedBrand.loginId || resolvedBrand.contactEmail,
        loginPassword: resolvedBrand.loginPassword,
      },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to assign client brand" }, { status: 500 });
  }
}
