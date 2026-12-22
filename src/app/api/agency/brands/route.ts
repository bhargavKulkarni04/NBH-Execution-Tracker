import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { deductAllocationUnits } from "@/lib/tx-guards";

const schema = z.object({
  name: z.string().min(1),
  contactName: z.string().min(1),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(6),
  loginPassword: z.string().min(4),
  campaignIds: z.array(z.string()).optional(),
  taskGrants: z
    .array(z.object({ campaignId: z.string().min(1), units: z.number().int().min(1) }))
    .optional(),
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

    const grantsInput =
      parsed.data.taskGrants && parsed.data.taskGrants.length > 0
        ? parsed.data.taskGrants
        : (parsed.data.campaignIds ?? []).map((id) => ({ campaignId: id, units: 0 }));

    const allocs =
      grantsInput.length > 0
        ? await prisma.agencyAllocation.findMany({
            where: {
              agencyId,
              campaignId: { in: grantsInput.map((g) => g.campaignId) },
            },
            include: { campaign: true },
          })
        : [];

    const resolvedGrants = grantsInput
      .map((g) => {
        const alloc = allocs.find((a) => a.campaignId === g.campaignId);
        // Only unassigned (NBH Direct) tasks can be attached to a Client Brand
        if (!alloc || alloc.allocatedUnits <= 0 || alloc.campaign.brandId) return null;
        const units = g.units > 0 ? Math.min(g.units, alloc.allocatedUnits) : alloc.allocatedUnits;
        return { alloc, units };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const totalLinkedUnits = resolvedGrants.reduce((sum, g) => sum + g.units, 0);

    const brand = await prisma.$transaction(async (tx) => {
      const created = await tx.brand.create({
        data: {
          name: parsed.data.name,
          contactName: parsed.data.contactName,
          contactEmail: parsed.data.contactEmail,
          contactPhone: parsed.data.contactPhone,
          loginId: parsed.data.contactEmail,
          loginPassword: parsed.data.loginPassword,
          planName: `Via ${agency.name}`,
          totalCredits: totalLinkedUnits,
          usedCredits: totalLinkedUnits,
          canAssignAgencies: false,
          canCreateFieldLinks: false,
          accessLevel: "VIEW_ONLY",
        },
      });

      for (const { alloc, units } of resolvedGrants) {
        if (units === alloc.allocatedUnits) {
          await tx.campaign.update({
            where: { id: alloc.campaignId },
            data: { brandId: created.id },
          });
        } else {
          const deducted = await deductAllocationUnits(tx, alloc.id, units);
          if (!deducted) {
            throw new Error(`Insufficient units left on ${alloc.campaign.name}`);
          }
          await tx.campaign.update({
            where: { id: alloc.campaignId },
            data: { totalTarget: { decrement: units } },
          });
          const splitCampaign = await tx.campaign.create({
            data: {
              name: `${created.name} — ${alloc.campaign.assetType}`,
              brandId: created.id,
              assetType: alloc.campaign.assetType,
              trackingMode: alloc.campaign.trackingMode,
              totalTarget: units,
              startDate: alloc.campaign.startDate,
              endDate: alloc.campaign.endDate,
              referenceCreativeUrl: alloc.campaign.referenceCreativeUrl,
              geofenceRadius: alloc.campaign.geofenceRadius,
              requirePlateOcr: alloc.campaign.requirePlateOcr,
              createdBy: `${agency.name} (Agency)`,
            },
          });
          await tx.agencyAllocation.create({
            data: {
              campaignId: splitCampaign.id,
              agencyId,
              allocatedUnits: units,
            },
          });
        }
      }
      return created;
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
