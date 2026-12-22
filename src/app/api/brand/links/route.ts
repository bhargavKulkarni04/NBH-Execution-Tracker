import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const brand = await prisma.brand.findUnique({ where: { id: brandId } });
    if (!brand || !brand.canCreateFieldLinks) {
      return NextResponse.json(
        { error: "Super Admin has disabled field link creation for your Brand." },
        { status: 403 }
      );
    }
    if (brand.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const { type, campaignId, name, phone, targetUnits } = body;
    if (!campaignId || !name || !phone) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { allocations: { include: { agency: true } } },
    });
    if (!campaign || campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    // Reuse existing Direct allocation or create one for Brand-direct field links
    let alloc = campaign.allocations.find((a) => a.agency.name === `${brand.name} (Direct)`);
    if (!alloc) {
      const directAgency = await prisma.agency.create({
        data: {
          name: `${brand.name} (Direct)`,
          pocName: brand.contactName,
          pocPhone: brand.contactPhone,
          pocEmail: brand.contactEmail,
          city: "Direct",
        },
      });
      const createdAlloc = await prisma.agencyAllocation.create({
        data: {
          campaignId: campaign.id,
          agencyId: directAgency.id,
          allocatedUnits: campaign.totalTarget,
        },
        include: { agency: true },
      });
      alloc = createdAlloc;
    }

    const token = crypto.randomBytes(6).toString("hex");
    if (type === "SUPERVISOR") {
      const link = await prisma.supervisorLink.create({
        data: {
          allocationId: alloc.id,
          supervisorName: name,
          phone,
          token: `sup-${token}`,
        },
      });
      return NextResponse.json(link, { status: 201 });
    }

    const link = await prisma.executorLink.create({
      data: {
        allocationId: alloc.id,
        executorName: name,
        executorPhone: phone,
        token: `exec-${token}`,
        targetUnits: Number(targetUnits) || 50,
      },
    });
    return NextResponse.json(link, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create link" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const brand = await prisma.brand.findUnique({ where: { id: brandId } });
    if (!brand || brand.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const { type, id } = body;
    if (type === "SUPERVISOR") {
      const existing = await prisma.supervisorLink.findUnique({
        where: { id },
        include: { allocation: { include: { campaign: true } } },
      });
      if (!existing || existing.allocation.campaign.brandId !== brandId) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      const updated = await prisma.supervisorLink.update({
        where: { id },
        data: { isActive: !existing.isActive },
      });
      return NextResponse.json(updated);
    }

    const existing = await prisma.executorLink.findUnique({
      where: { id },
      include: { allocation: { include: { campaign: true } } },
    });
    if (!existing || existing.allocation.campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const updated = await prisma.executorLink.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to toggle link" }, { status: 500 });
  }
}
