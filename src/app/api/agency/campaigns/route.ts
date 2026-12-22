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
