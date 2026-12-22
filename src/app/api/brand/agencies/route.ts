import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";

const assignSchema = z.object({
  campaignId: z.string().min(1),
  agencyName: z.string().min(2),
  pocName: z.string().min(2),
  pocPhone: z.string().min(6),
  pocEmail: z.string().email().optional().or(z.literal("")),
  city: z.string().min(2),
  allocatedUnits: z.number().int().min(1),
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
    const campaign = await prisma.campaign.findUnique({
      where: { id: d.campaignId },
      include: { allocations: true },
    });

    if (!campaign || campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const alreadyAllocated = campaign.allocations.reduce(
      (sum, a) => sum + a.allocatedUnits,
      0
    );
    const remaining = campaign.totalTarget - alreadyAllocated;
    if (d.allocatedUnits > remaining) {
      return NextResponse.json(
        { error: `Only ${remaining} units left to assign for this campaign.` },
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

    const agency =
      existingAgency ??
      (await prisma.agency.create({
        data: {
          name: d.agencyName,
          pocName: d.pocName,
          pocPhone: d.pocPhone,
          pocEmail: normalizedEmail || `${d.pocPhone.replace(/\D/g, "")}@agency.local`,
          loginId: normalizedEmail || d.pocPhone.trim(),
          city: d.city,
          status: "ACTIVE",
        },
      }));

    const allocation = await prisma.agencyAllocation.create({
      data: {
        campaignId: campaign.id,
        agencyId: agency.id,
        allocatedUnits: d.allocatedUnits,
      },
    });

    await prisma.auditLog.create({
      data: {
        actor: `Brand (${brandId})`,
        action: "ASSIGN_AGENCY",
        entityType: "AgencyAllocation",
        entityId: allocation.id,
        details: `Assigned ${d.allocatedUnits} units of "${campaign.name}" to ${agency.name}`,
      },
    });

    return NextResponse.json({ allocation, agency }, { status: 201 });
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

    const otherAllocated = alloc.campaign.allocations
      .filter((a) => a.id !== id)
      .reduce((s, a) => s + a.allocatedUnits, 0);
    if (otherAllocated + allocatedUnits > alloc.campaign.totalTarget) {
      return NextResponse.json(
        { error: `Exceeds campaign target (${alloc.campaign.totalTarget})` },
        { status: 400 }
      );
    }

    const updated = await prisma.agencyAllocation.update({
      where: { id },
      data: { allocatedUnits },
    });

    if (body.agencyName || body.pocName || body.pocPhone || body.city) {
      await prisma.agency.update({
        where: { id: alloc.agencyId },
        data: {
          name: body.agencyName ? String(body.agencyName) : undefined,
          pocName: body.pocName ? String(body.pocName) : undefined,
          pocPhone: body.pocPhone ? String(body.pocPhone) : undefined,
          city: body.city ? String(body.city) : undefined,
        },
      });
    }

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
