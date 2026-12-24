import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";

const assignSchema = z.object({
  agencyId: z.string().optional(),
  agencyName: z.string().min(2).optional(),
  pocName: z.string().min(2).optional(),
  pocPhone: z.string().min(6).optional(),
  pocEmail: z.string().email().optional().or(z.literal("")),
  loginPassword: z.string().min(4).optional().or(z.literal("")),
  city: z.string().min(2).optional(),
  campaignId: z.string().optional(),
  allocatedUnits: z.number().int().min(1).optional(),
  taskGrants: z
    .array(z.object({ campaignId: z.string().min(1), units: z.number().int().min(1) }))
    .optional(),
});

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const brand = await prisma.brand.findUnique({ where: { id: brandId } });
    if (!brand || !brand.canAssignAgencies) {
      return NextResponse.json(
        { error: "Super Admin has not enabled Agency assignment for your Brand." },
        { status: 403 }
      );
    }
    if (brand.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const grants =
      d.taskGrants && d.taskGrants.length > 0
        ? d.taskGrants
        : d.campaignId && d.allocatedUnits
          ? [{ campaignId: d.campaignId, units: d.allocatedUnits }]
          : [];

    if (grants.length === 0) {
      return NextResponse.json(
        { error: "Select at least one asset campaign and enter units to assign." },
        { status: 400 }
      );
    }

    const campaigns = await prisma.campaign.findMany({
      where: { id: { in: grants.map((g) => g.campaignId) }, brandId },
      include: { allocations: true },
    });

    for (const g of grants) {
      const camp = campaigns.find((c) => c.id === g.campaignId);
      if (!camp) {
        return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
      }
      const alreadyAllocated = camp.allocations.reduce((sum, a) => sum + a.allocatedUnits, 0);
      const remaining = camp.totalTarget - alreadyAllocated;
      if (g.units > remaining) {
        return NextResponse.json(
          { error: `Only ${remaining} units left to assign for "${camp.name}".` },
          { status: 400 }
        );
      }
    }

    let agency = d.agencyId
      ? await prisma.agency.findFirst({
          where: {
            id: d.agencyId,
            status: "ACTIVE",
            allocations: { some: { campaign: { brandId } } },
          },
        })
      : null;
    if (d.agencyId && !agency) {
      return NextResponse.json(
        { error: "Selected agency is not linked to your Brand." },
        { status: 403 }
      );
    }
    let isNewAgency = false;

    if (!agency) {
      if (!d.agencyName || !d.pocName || !d.pocPhone || !d.city) {
        return NextResponse.json(
          { error: "Please select an existing Agency or fill all new Agency details." },
          { status: 400 }
        );
      }
      const normalizedEmail = d.pocEmail ? d.pocEmail.trim() : "";
      const existingAgency = await prisma.agency.findFirst({
        where: normalizedEmail
          ? {
              OR: [
                { loginId: { equals: normalizedEmail, mode: "insensitive" } },
                { pocEmail: { equals: normalizedEmail, mode: "insensitive" } },
                { pocPhone: d.pocPhone.trim() },
              ],
            }
          : { pocPhone: d.pocPhone.trim() },
      });

      if (existingAgency) {
        agency = existingAgency;
      } else {
        isNewAgency = true;
        const generatedPass = d.loginPassword?.trim() || Math.random().toString(36).slice(-8);
        agency = await prisma.agency.create({
          data: {
            name: d.agencyName,
            pocName: d.pocName,
            pocPhone: d.pocPhone,
            pocEmail: normalizedEmail || `${d.pocPhone.replace(/\D/g, "")}@agency.local`,
            loginId: normalizedEmail || d.pocPhone.trim(),
            loginPassword: generatedPass,
            city: d.city,
            status: "ACTIVE",
          },
        });
      }
    }

    const createdAllocations = [];
    for (const g of grants) {
      const camp = campaigns.find((c) => c.id === g.campaignId)!;
      const alloc = await prisma.agencyAllocation.create({
        data: {
          campaignId: camp.id,
          agencyId: agency.id,
          allocatedUnits: g.units,
        },
      });
      createdAllocations.push(alloc);
      await prisma.auditLog.create({
        data: {
          actor: `Brand (${brand.name})`,
          action: "ASSIGN_AGENCY",
          entityType: "AgencyAllocation",
          entityId: alloc.id,
          details: `Assigned ${g.units} units of "${camp.name}" to ${agency.name}`,
        },
      });
    }

    return NextResponse.json(
      {
        allocations: createdAllocations,
        allocation: createdAllocations[0],
        agency: {
          id: agency.id,
          name: agency.name,
          pocName: agency.pocName,
          pocPhone: agency.pocPhone,
          loginId: agency.loginId || agency.pocEmail,
          loginPassword: agency.loginPassword,
        },
        isNewAgency,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to assign agency" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const brand = await prisma.brand.findUnique({ where: { id: brandId } });
    if (!brand || !brand.canAssignAgencies) {
      return NextResponse.json(
        { error: "Super Admin has not enabled Agency assignment for your Brand." },
        { status: 403 }
      );
    }
    if (brand.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const id = String(body.id ?? "");
    const allocatedUnits = Number(body.allocatedUnits ?? 0);
    const nextCampaignId = body.campaignId ? String(body.campaignId) : undefined;
    if (!id || allocatedUnits < 1) {
      return NextResponse.json({ error: "Invalid allocation units" }, { status: 400 });
    }

    const alloc = await prisma.agencyAllocation.findUnique({
      where: { id },
      include: { campaign: { include: { allocations: true } } },
    });
    if (!alloc || alloc.campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const targetCampaignId = nextCampaignId ?? alloc.campaignId;
    const targetCampaign =
      targetCampaignId === alloc.campaignId
        ? alloc.campaign
        : await prisma.campaign.findUnique({
            where: { id: targetCampaignId },
            include: { allocations: true },
          });

    if (!targetCampaign || targetCampaign.brandId !== brandId) {
      return NextResponse.json({ error: "Target campaign not found" }, { status: 404 });
    }

    const otherAllocated = targetCampaign.allocations
      .filter((a) => a.id !== id)
      .reduce((s, a) => s + a.allocatedUnits, 0);
    if (otherAllocated + allocatedUnits > targetCampaign.totalTarget) {
      const maxAllowed = Math.max(0, targetCampaign.totalTarget - otherAllocated);
      return NextResponse.json(
        { error: `Only ${maxAllowed} units available on "${targetCampaign.name}" (target ${targetCampaign.totalTarget}).` },
        { status: 400 }
      );
    }

    const updated = await prisma.agencyAllocation.update({
      where: { id },
      data: {
        campaignId: targetCampaignId,
        allocatedUnits,
      },
    });

    if (
      body.agencyName ||
      body.pocName ||
      body.pocPhone ||
      body.pocEmail ||
      body.loginPassword ||
      body.city
    ) {
      const nextEmail = body.pocEmail ? String(body.pocEmail).trim() : undefined;
      const nextPass = body.loginPassword ? String(body.loginPassword).trim() : undefined;
      await prisma.agency.update({
        where: { id: alloc.agencyId },
        data: {
          name: body.agencyName ? String(body.agencyName) : undefined,
          pocName: body.pocName ? String(body.pocName) : undefined,
          pocPhone: body.pocPhone ? String(body.pocPhone) : undefined,
          pocEmail: nextEmail,
          loginId: nextEmail,
          loginPassword: nextPass || undefined,
          city: body.city ? String(body.city) : undefined,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        actor: `Brand (${brand.name})`,
        action: "UPDATE_AGENCY_ALLOCATION",
        entityType: "AgencyAllocation",
        entityId: id,
        details: `Updated "${targetCampaign.name}" allocation to ${allocatedUnits} units`,
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to update allocation" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const alloc = await prisma.agencyAllocation.findUnique({
      where: { id },
      include: { campaign: true, executorLinks: { include: { submissions: true } } },
    });
    if (!alloc || alloc.campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const hasSubs = alloc.executorLinks.some((e) => e.submissions.length > 0);
    if (hasSubs) {
      return NextResponse.json(
        { error: "Cannot remove agency with existing photo submissions" },
        { status: 400 }
      );
    }

    await prisma.agencyAllocation.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to remove allocation" }, { status: 500 });
  }
}
