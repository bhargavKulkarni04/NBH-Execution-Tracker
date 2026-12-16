import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const createAgencySchema = z.object({
  name: z.string().min(2),
  pocName: z.string().min(2),
  pocPhone: z.string().min(6),
  pocEmail: z.string().email(),
  city: z.string().min(2),
  loginId: z.string().optional(),
  loginPassword: z.string().optional(),
  totalCredits: z.number().int().min(0).optional(),
  canWorkWithBrands: z.boolean().optional(),
  canSubAssignAgencies: z.boolean().optional(),
  canCreateFieldLinks: z.boolean().optional(),
});

const patchAgencySchema = z.object({
  id: z.string(),
  action: z.enum(["TOGGLE_STATUS", "TOGGLE_EXECUTOR_LINK", "TOGGLE_SUPERVISOR_LINK", "EDIT"]),
  linkId: z.string().optional(),
  name: z.string().optional(),
  pocName: z.string().optional(),
  pocPhone: z.string().optional(),
  pocEmail: z.string().optional(),
  city: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createAgencySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const agency = await prisma.agency.create({
      data: {
        name: d.name,
        pocName: d.pocName,
        pocPhone: d.pocPhone,
        pocEmail: d.pocEmail,
        city: d.city,
        loginId: d.loginId || d.pocEmail,
        loginPassword: d.loginPassword || "",
        totalCredits: d.totalCredits ?? 0,
        canWorkWithBrands: d.canWorkWithBrands ?? true,
        canSubAssignAgencies: d.canSubAssignAgencies ?? false,
        canCreateFieldLinks: d.canCreateFieldLinks ?? true,
      },
    });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "ONBOARD_AGENCY",
        entityType: "Agency",
        entityId: agency.id,
        details: `Onboarded agency ${agency.name} (${agency.city})`,
      },
    });
    return NextResponse.json(agency, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to onboard agency" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = patchAgencySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    if (parsed.data.action === "TOGGLE_EXECUTOR_LINK" && parsed.data.linkId) {
      const link = await prisma.executorLink.findUnique({ where: { id: parsed.data.linkId } });
      if (!link) return NextResponse.json({ error: "Link not found" }, { status: 404 });
      const updated = await prisma.executorLink.update({
        where: { id: link.id },
        data: { isActive: !link.isActive },
      });
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: updated.isActive ? "ACTIVATE_LINK" : "REVOKE_LINK",
          entityType: "ExecutorLink",
          entityId: link.id,
          details: `${updated.isActive ? "Activated" : "Revoked"} executor link for ${link.executorName}`,
        },
      });
      return NextResponse.json(updated);
    }

    if (parsed.data.action === "TOGGLE_SUPERVISOR_LINK" && parsed.data.linkId) {
      const link = await prisma.supervisorLink.findUnique({ where: { id: parsed.data.linkId } });
      if (!link) return NextResponse.json({ error: "Link not found" }, { status: 404 });
      const updated = await prisma.supervisorLink.update({
        where: { id: link.id },
        data: { isActive: !link.isActive },
      });
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: updated.isActive ? "ACTIVATE_LINK" : "REVOKE_LINK",
          entityType: "SupervisorLink",
          entityId: link.id,
          details: `${updated.isActive ? "Activated" : "Revoked"} supervisor link for ${link.supervisorName}`,
        },
      });
      return NextResponse.json(updated);
    }

    if (parsed.data.action === "EDIT") {
      const existing = await prisma.agency.findUnique({ where: { id: parsed.data.id } });
      if (!existing) return NextResponse.json({ error: "Agency not found" }, { status: 404 });
      const updated = await prisma.agency.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name ?? existing.name,
          pocName: parsed.data.pocName ?? existing.pocName,
          pocPhone: parsed.data.pocPhone ?? existing.pocPhone,
          pocEmail: parsed.data.pocEmail ?? existing.pocEmail,
          city: parsed.data.city ?? existing.city,
        },
      });
      return NextResponse.json(updated);
    }

    const existing = await prisma.agency.findUnique({ where: { id: parsed.data.id } });
    if (!existing) return NextResponse.json({ error: "Agency not found" }, { status: 404 });

    const nextStatus = existing.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const updated = await prisma.agency.update({
      where: { id: existing.id },
      data: { status: nextStatus },
    });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: nextStatus === "ACTIVE" ? "ACTIVATE_AGENCY" : "SUSPEND_AGENCY",
        entityType: "Agency",
        entityId: existing.id,
        details: `${nextStatus === "ACTIVE" ? "Activated" : "Suspended"} ${existing.name}`,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to update agency" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const existing = await prisma.agency.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Agency not found" }, { status: 404 });

    await prisma.agency.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "DELETE_AGENCY",
        entityType: "Agency",
        entityId: id,
        details: `Deleted agency ${existing.name}`,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to delete agency" }, { status: 500 });
  }
}
