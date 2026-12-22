import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { deductAllocationUnits } from "@/lib/tx-guards";

const subAssignSchema = z.object({
  allocationId: z.string().min(1),
  units: z.number().int().min(1),
  subAgencyId: z.string().optional(),
  newSubAgency: z
    .object({
      name: z.string().min(2),
      pocName: z.string().min(2),
      pocPhone: z.string().min(6),
      pocEmail: z.string().email(),
      city: z.string().min(2),
      loginId: z.string().optional(),
      loginPassword: z.string().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const agencyId = cookieStore.get("nbh_agency_id")?.value;
    if (!agencyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency || agency.status !== "ACTIVE") {
      return NextResponse.json({ error: "Agency not active" }, { status: 403 });
    }
    if (!agency.canSubAssignAgencies) {
      return NextResponse.json(
        { error: "Super Admin has not enabled Sub-Assignment for your Agency." },
        { status: 403 }
      );
    }
    if (agency.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = subAssignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { allocationId, units, subAgencyId, newSubAgency } = parsed.data;

    const parentAlloc = await prisma.agencyAllocation.findUnique({
      where: { id: allocationId },
      include: { campaign: true },
    });
    if (!parentAlloc || parentAlloc.agencyId !== agencyId) {
      return NextResponse.json({ error: "Allocation not found" }, { status: 404 });
    }
    if (units > parentAlloc.allocatedUnits) {
      return NextResponse.json(
        { error: `Only ${parentAlloc.allocatedUnits} units available to forward.` },
        { status: 400 }
      );
    }

    let targetAgency = subAgencyId
      ? await prisma.agency.findUnique({ where: { id: subAgencyId } })
      : null;

    if (!targetAgency && newSubAgency) {
      targetAgency = await prisma.agency.create({
        data: {
          name: newSubAgency.name,
          pocName: newSubAgency.pocName,
          pocPhone: newSubAgency.pocPhone,
          pocEmail: newSubAgency.pocEmail,
          city: newSubAgency.city,
          loginId: newSubAgency.loginId || newSubAgency.pocEmail,
          loginPassword:
            newSubAgency.loginPassword || Math.random().toString(36).slice(-8),
          totalCredits: 0,
          canWorkWithBrands: false,
          canSubAssignAgencies: false,
          canCreateFieldLinks: true,
        },
      });
    }

    if (!targetAgency || targetAgency.id === agencyId) {
      return NextResponse.json(
        { error: "Please select or create a valid sub-agency." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const deducted = await deductAllocationUnits(tx, parentAlloc.id, units);
      if (!deducted) {
        throw new Error(`Only ${parentAlloc.allocatedUnits} units available to forward.`);
      }

      const existingTargetAlloc = await tx.agencyAllocation.findFirst({
        where: { campaignId: parentAlloc.campaignId, agencyId: targetAgency.id },
      });

      if (existingTargetAlloc) {
        await tx.agencyAllocation.update({
          where: { id: existingTargetAlloc.id },
          data: { allocatedUnits: { increment: units } },
        });
      } else {
        await tx.agencyAllocation.create({
          data: {
            campaignId: parentAlloc.campaignId,
            agencyId: targetAgency.id,
            allocatedUnits: units,
          },
        });
      }
    });

    await prisma.auditLog.create({
      data: {
        actor: `Agency (${agency.name})`,
        action: "SUB_ASSIGN_AGENCY",
        entityType: "Campaign",
        entityId: parentAlloc.campaignId,
        details: `${agency.name} forwarded ${units} units of ${parentAlloc.campaign.name} to sub-agency ${targetAgency.name}`,
      },
    });

    return NextResponse.json({
      ok: true,
      subAgency: {
        id: targetAgency.id,
        name: targetAgency.name,
        pocName: targetAgency.pocName,
        pocPhone: targetAgency.pocPhone,
        loginId: targetAgency.loginId || targetAgency.pocEmail,
        loginPassword: targetAgency.loginPassword,
      },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to sub-assign units" }, { status: 500 });
  }
}
