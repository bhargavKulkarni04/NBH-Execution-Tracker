import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { type, allocationId, name, phone, targetUnits, supervisorLinkId } = body;
    if (!allocationId || !name || !phone) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const alloc = await prisma.agencyAllocation.findUnique({
      where: { id: allocationId },
      include: { agency: true },
    });
    if (!alloc || !alloc.agency.canCreateFieldLinks) {
      return NextResponse.json(
        { error: "Super Admin has disabled field link creation for this Agency." },
        { status: 403 }
      );
    }
    if (alloc.agency.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const token = crypto.randomBytes(6).toString("hex");

    if (type === "SUPERVISOR") {
      const link = await prisma.supervisorLink.create({
        data: {
          allocationId,
          supervisorName: name,
          phone,
          token: `sup-${token}`,
        },
      });
      return NextResponse.json(link, { status: 201 });
    }

    const link = await prisma.executorLink.create({
      data: {
        allocationId,
        supervisorLinkId: supervisorLinkId || null,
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
    const body = await req.json();
    const { type, id } = body;
    if (type === "SUPERVISOR") {
      const existing = await prisma.supervisorLink.findUnique({ where: { id } });
      if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
      const updated = await prisma.supervisorLink.update({
        where: { id },
        data: { isActive: !existing.isActive },
      });
      return NextResponse.json(updated);
    }
    const existing = await prisma.executorLink.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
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
