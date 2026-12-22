import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const createAgencySchema = z.object({
  name: z.string().min(2),
  pocName: z.string().min(2),
  pocPhone: z.string().min(6),
  pocEmail: z.string().email(),
  city: z.string().min(2),
  loginId: z.string().optional(),
  loginPassword: z.string().optional(),
  totalCredits: z.number().int().min(0).optional(),
  assetGrants: z
    .array(
      z.object({
        assetType: z.string().min(1),
        credits: z.number().int().min(1),
      })
    )
    .optional(),
  canWorkWithBrands: z.boolean().optional(),
  canSubAssignAgencies: z.boolean().optional(),
  canCreateFieldLinks: z.boolean().optional(),
  accessLevel: z.enum(["EDIT", "VIEW_ONLY"]).optional(),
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
  loginId: z.string().optional(),
  loginPassword: z.string().optional(),
  canWorkWithBrands: z.boolean().optional(),
  canSubAssignAgencies: z.boolean().optional(),
  canCreateFieldLinks: z.boolean().optional(),
  accessLevel: z.enum(["EDIT", "VIEW_ONLY"]).optional(),
  assetGrants: z
    .array(
      z.object({
        assetType: z.string().min(1),
        credits: z.number().int().min(1),
      })
    )
    .optional(),
});

export async function POST(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = createAgencySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const normalizedLogin = (d.loginId || d.pocEmail).trim();
    const existingAgency = await prisma.agency.findFirst({
      where: {
        OR: [
          { loginId: { equals: normalizedLogin, mode: "insensitive" } },
          { pocEmail: { equals: d.pocEmail.trim(), mode: "insensitive" } },
        ],
      },
    });
    if (existingAgency) {
      return NextResponse.json(
        {
          error: `Agency "${existingAgency.name}" already exists with this email/login ID. Edit or assign that agency instead.`,
        },
        { status: 409 }
      );
    }

    const grants = d.assetGrants ?? [];
    const computedTotal =
      grants.length > 0
        ? grants.reduce((sum, g) => sum + g.credits, 0)
        : (d.totalCredits ?? 0);

    const agency = await prisma.agency.create({
      data: {
        name: d.name,
        pocName: d.pocName,
        pocPhone: d.pocPhone,
        pocEmail: d.pocEmail,
        city: d.city,
        loginId: d.loginId || d.pocEmail,
        loginPassword: d.loginPassword || "",
        totalCredits: computedTotal,
        usedCredits: grants.length > 0 ? computedTotal : 0,
        canWorkWithBrands: d.canWorkWithBrands ?? true,
        canSubAssignAgencies: d.canSubAssignAgencies ?? false,
        canCreateFieldLinks: d.canCreateFieldLinks ?? true,
        accessLevel: d.accessLevel ?? "EDIT",
      },
    });

    if (grants.length > 0) {
      for (const g of grants) {
        const campaign = await prisma.campaign.create({
          data: {
            name: `${agency.name} — ${g.assetType}`,
            assetType: g.assetType,
            trackingMode: "MOVING",
            totalTarget: g.credits,
            startDate: new Date(),
            endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            referenceCreativeUrl: "",
            createdBy: "Super Admin (NBH)",
          },
        });
        await prisma.agencyAllocation.create({
          data: {
            campaignId: campaign.id,
            agencyId: agency.id,
            allocatedUnits: g.credits,
          },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "ONBOARD_AGENCY",
        entityType: "Agency",
        entityId: agency.id,
        details:
          grants.length > 0
            ? `Onboarded agency ${agency.name} (${agency.city}) with ${computedTotal} asset-wise credits: ${grants.map((g) => `${g.credits} ${g.assetType}`).join(", ")}`
            : `Onboarded agency ${agency.name} (${agency.city}) with ${computedTotal} credits`,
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
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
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

      const grants = parsed.data.assetGrants ?? [];
      const extraTotal = grants.reduce((sum, g) => sum + g.credits, 0);

      const updated = await prisma.agency.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name ?? existing.name,
          pocName: parsed.data.pocName ?? existing.pocName,
          pocPhone: parsed.data.pocPhone ?? existing.pocPhone,
          pocEmail: parsed.data.pocEmail ?? existing.pocEmail,
          city: parsed.data.city ?? existing.city,
          loginId: parsed.data.loginId ?? existing.loginId,
          loginPassword: parsed.data.loginPassword ?? existing.loginPassword,
          canWorkWithBrands: parsed.data.canWorkWithBrands ?? existing.canWorkWithBrands,
          canSubAssignAgencies: parsed.data.canSubAssignAgencies ?? existing.canSubAssignAgencies,
          canCreateFieldLinks: parsed.data.canCreateFieldLinks ?? existing.canCreateFieldLinks,
          accessLevel: parsed.data.accessLevel ?? existing.accessLevel,
          totalCredits: existing.totalCredits + extraTotal,
          usedCredits: existing.usedCredits + extraTotal,
        },
      });

      if (grants.length > 0) {
        for (const g of grants) {
          const campaign = await prisma.campaign.create({
            data: {
              name: `${updated.name} — ${g.assetType}`,
              assetType: g.assetType,
              trackingMode: "MOVING",
              totalTarget: g.credits,
              startDate: new Date(),
              endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              referenceCreativeUrl: "",
              createdBy: "Super Admin (NBH)",
            },
          });
          await prisma.agencyAllocation.create({
            data: {
              campaignId: campaign.id,
              agencyId: existing.id,
              allocatedUnits: g.credits,
            },
          });
        }
      }

      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "EDIT_AGENCY",
          entityType: "Agency",
          entityId: existing.id,
          details:
            extraTotal > 0
              ? `Updated ${updated.name} and granted +${extraTotal} asset-wise credits`
              : `Updated details & permissions for ${updated.name}`,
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
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const existing = await prisma.agency.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Agency not found" }, { status: 404 });

    await prisma.agency.delete({ where: { id } });
    // Clean up any Agency-only asset campaigns that have no linked Brand
    await prisma.campaign.deleteMany({
      where: {
        brandId: null,
        allocations: { none: {} },
      },
    });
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
