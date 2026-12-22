import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const createBrandSchema = z.object({
  name: z.string().min(2),
  contactName: z.string().min(2),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(6),
  planName: z.string().min(2),
  loginId: z.string().min(3),
  loginPassword: z.string().min(4),
  totalCredits: z.number().int().min(1),
  allowedModes: z.enum(["FIXED", "MOVING", "BOTH"]),
  canAssignAgencies: z.boolean().optional(),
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
  // Combined Campaign / Asset Grant fields
  grantCampaign: z.boolean().optional(),
  campaignName: z.string().optional(),
  assetType: z.string().optional(),
  trackingMode: z.enum(["FIXED", "MOVING"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  geofenceRadius: z.number().int().optional(),
  requirePlateOcr: z.boolean().optional(),
  referenceCreativeUrl: z.string().optional(),
  agencyId: z.string().optional(),
  newAgency: z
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

const patchBrandSchema = z.object({
  id: z.string(),
  action: z.enum(["TOPUP", "TOGGLE_STATUS", "EDIT"]),
  delta: z.number().int().optional(),
  reason: z.string().optional(),
  name: z.string().optional(),
  contactName: z.string().optional(),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  planName: z.string().optional(),
  loginId: z.string().optional(),
  loginPassword: z.string().optional(),
  planExpiresAt: z.string().optional(),
  canAssignAgencies: z.boolean().optional(),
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
  agencyId: z.string().optional(),
  newAgency: z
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
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = createBrandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const grants = d.assetGrants?.filter((g) => g.credits > 0) ?? [];
    const computedTotal =
      grants.length > 0
        ? grants.reduce((sum, g) => sum + g.credits, 0)
        : d.totalCredits;

    const brand = await prisma.brand.create({
      data: {
        name: d.name,
        contactName: d.contactName,
        contactEmail: d.contactEmail,
        contactPhone: d.contactPhone,
        planName: d.planName,
        loginId: d.loginId,
        loginPassword: d.loginPassword,
        totalCredits: computedTotal,
        usedCredits: grants.length > 0 || d.grantCampaign ? computedTotal : 0,
        allowedModes: d.allowedModes,
        canAssignAgencies: d.canAssignAgencies ?? true,
        canCreateFieldLinks: d.canCreateFieldLinks ?? false,
        accessLevel: d.accessLevel ?? "EDIT",
        planExpiresAt: d.endDate
          ? new Date(d.endDate)
          : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.creditLedger.create({
      data: {
        brandId: brand.id,
        delta: computedTotal,
        reason: `${d.planName} Plan Activated`,
        actor: "Super Admin (NBH)",
      },
    });

    let resolvedAgencyId = d.agencyId || undefined;
    if (!resolvedAgencyId && d.newAgency) {
      const createdAgency = await prisma.agency.create({
        data: {
          name: d.newAgency.name,
          pocName: d.newAgency.pocName,
          pocPhone: d.newAgency.pocPhone,
          pocEmail: d.newAgency.pocEmail,
          city: d.newAgency.city,
          loginId: d.newAgency.loginId || d.newAgency.pocEmail,
          loginPassword: d.newAgency.loginPassword || Math.random().toString(36).slice(-8),
          totalCredits: 0,
          canWorkWithBrands: true,
          canSubAssignAgencies: false,
          canCreateFieldLinks: true,
        },
      });
      resolvedAgencyId = createdAgency.id;
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "ONBOARD_AGENCY",
          entityType: "Agency",
          entityId: createdAgency.id,
          details: `Onboarded agency ${createdAgency.name} (${createdAgency.city}) inline with brand ${brand.name}`,
        },
      });
    }

    if (grants.length > 0) {
      for (const g of grants) {
        const campaign = await prisma.campaign.create({
          data: {
            name: d.campaignName ? `${d.campaignName} — ${g.assetType}` : `${brand.name} — ${g.assetType}`,
            brandId: brand.id,
            assetType: g.assetType,
            trackingMode: d.trackingMode ?? "MOVING",
            totalTarget: g.credits,
            startDate: d.startDate ? new Date(d.startDate) : new Date(),
            endDate: d.endDate
              ? new Date(d.endDate)
              : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            referenceCreativeUrl: d.referenceCreativeUrl || "",
            geofenceRadius: d.geofenceRadius ?? 150,
            requirePlateOcr: d.requirePlateOcr ?? true,
            createdBy: "Super Admin (NBH)",
          },
        });
        await prisma.creditLedger.create({
          data: {
            brandId: brand.id,
            delta: -g.credits,
            reason: `Granted Task: ${campaign.name}`,
            actor: "Super Admin (NBH)",
          },
        });
        if (resolvedAgencyId) {
          await prisma.agencyAllocation.create({
            data: {
              campaignId: campaign.id,
              agencyId: resolvedAgencyId,
              allocatedUnits: g.credits,
            },
          });
        }
      }
    } else if (d.grantCampaign && d.campaignName && d.assetType) {
      const campaign = await prisma.campaign.create({
        data: {
          name: d.campaignName,
          brandId: brand.id,
          assetType: d.assetType,
          trackingMode: d.trackingMode ?? "MOVING",
          totalTarget: d.totalCredits,
          startDate: d.startDate ? new Date(d.startDate) : new Date(),
          endDate: d.endDate
            ? new Date(d.endDate)
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          referenceCreativeUrl: d.referenceCreativeUrl || "",
          geofenceRadius: d.geofenceRadius ?? 150,
          requirePlateOcr: d.requirePlateOcr ?? true,
          createdBy: "Super Admin (NBH)",
        },
      });

      await prisma.creditLedger.create({
        data: {
          brandId: brand.id,
          delta: -d.totalCredits,
          reason: `Granted Campaign: ${campaign.name} (${d.assetType})`,
          actor: "Super Admin (NBH)",
        },
      });

      if (resolvedAgencyId) {
        await prisma.agencyAllocation.create({
          data: {
            campaignId: campaign.id,
            agencyId: resolvedAgencyId,
            allocatedUnits: d.totalCredits,
          },
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "ONBOARD_BRAND",
        entityType: "Brand",
        entityId: brand.id,
        details: `Onboarded ${brand.name} (${brand.planName}, ${brand.totalCredits} units)`,
      },
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to create brand" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = patchBrandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const existing = await prisma.brand.findUnique({ where: { id: parsed.data.id } });
    if (!existing) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    if (parsed.data.action === "TOPUP") {
      const delta = parsed.data.delta ?? 0;
      if (delta <= 0) {
        return NextResponse.json({ error: "Top-up credits must be positive" }, { status: 400 });
      }
      const updated = await prisma.brand.update({
        where: { id: existing.id },
        data: { totalCredits: { increment: delta } },
      });
      await prisma.creditLedger.create({
        data: {
          brandId: existing.id,
          delta,
          reason: parsed.data.reason || "Credit Top-Up by Super Admin",
          actor: "Super Admin (NBH)",
        },
      });
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "TOPUP_CREDITS",
          entityType: "Brand",
          entityId: existing.id,
          details: `Added +${delta} credits to ${existing.name}`,
        },
      });
      return NextResponse.json(updated);
    }

    if (parsed.data.action === "EDIT") {
      const grants = parsed.data.assetGrants ?? [];
      const extraTotal = grants.reduce((sum, g) => sum + g.credits, 0);

      const updated = await prisma.brand.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name ?? existing.name,
          contactName: parsed.data.contactName ?? existing.contactName,
          contactEmail: parsed.data.contactEmail ?? existing.contactEmail,
          contactPhone: parsed.data.contactPhone ?? existing.contactPhone,
          planName: parsed.data.planName ?? existing.planName,
          loginId: parsed.data.loginId ?? existing.loginId,
          loginPassword: parsed.data.loginPassword ?? existing.loginPassword,
          planExpiresAt: parsed.data.planExpiresAt
            ? new Date(parsed.data.planExpiresAt)
            : existing.planExpiresAt,
          canAssignAgencies: parsed.data.canAssignAgencies ?? existing.canAssignAgencies,
          canCreateFieldLinks: parsed.data.canCreateFieldLinks ?? existing.canCreateFieldLinks,
          accessLevel: parsed.data.accessLevel ?? existing.accessLevel,
          totalCredits: existing.totalCredits + extraTotal,
          usedCredits: existing.usedCredits + extraTotal,
        },
      });

      let resolvedAgencyId = parsed.data.agencyId || undefined;
      if (!resolvedAgencyId && parsed.data.newAgency) {
        const na = parsed.data.newAgency;
        const createdAgency = await prisma.agency.create({
          data: {
            name: na.name,
            pocName: na.pocName,
            pocPhone: na.pocPhone,
            pocEmail: na.pocEmail,
            city: na.city,
            loginId: na.loginId || na.pocEmail,
            loginPassword: na.loginPassword || Math.random().toString(36).slice(-8),
            totalCredits: 0,
            canWorkWithBrands: true,
            canSubAssignAgencies: false,
            canCreateFieldLinks: true,
          },
        });
        resolvedAgencyId = createdAgency.id;
      }

      if (grants.length > 0) {
        await prisma.creditLedger.create({
          data: {
            brandId: existing.id,
            delta: extraTotal,
            reason: `Asset-Wise Grant Added via Edit (${grants.map((g) => `${g.credits} ${g.assetType}`).join(", ")})`,
            actor: "Super Admin (NBH)",
          },
        });
        for (const g of grants) {
          const campaign = await prisma.campaign.create({
            data: {
              name: `${updated.name} — ${g.assetType}`,
              brandId: existing.id,
              assetType: g.assetType,
              trackingMode: "MOVING",
              totalTarget: g.credits,
              startDate: new Date(),
              endDate: updated.planExpiresAt ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              referenceCreativeUrl: "",
              createdBy: "Super Admin (NBH)",
            },
          });
          await prisma.creditLedger.create({
            data: {
              brandId: existing.id,
              delta: -g.credits,
              reason: `Granted Task: ${campaign.name}`,
              actor: "Super Admin (NBH)",
            },
          });
          if (resolvedAgencyId) {
            await prisma.agencyAllocation.create({
              data: {
                campaignId: campaign.id,
                agencyId: resolvedAgencyId,
                allocatedUnits: g.credits,
              },
            });
          }
        }
      }

      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "EDIT_BRAND",
          entityType: "Brand",
          entityId: existing.id,
          details:
            extraTotal > 0
              ? `Updated ${updated.name} and granted +${extraTotal} asset-wise credits`
              : `Updated details & permissions for ${updated.name}`,
        },
      });
      return NextResponse.json(updated);
    }

    const nextStatus = existing.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const updated = await prisma.brand.update({
      where: { id: existing.id },
      data: { status: nextStatus },
    });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: nextStatus === "ACTIVE" ? "ACTIVATE_BRAND" : "SUSPEND_BRAND",
        entityType: "Brand",
        entityId: existing.id,
        details: `${nextStatus === "ACTIVE" ? "Activated" : "Suspended"} ${existing.name}`,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to update brand" }, { status: 500 });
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

    const existing = await prisma.brand.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Brand not found" }, { status: 404 });

    await prisma.brand.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "DELETE_BRAND",
        entityType: "Brand",
        entityId: id,
        details: `Deleted brand ${existing.name}`,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to delete brand" }, { status: 500 });
  }
}
