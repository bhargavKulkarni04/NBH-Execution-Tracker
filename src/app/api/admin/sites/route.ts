import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const createSiteSchema = z.object({
  name: z.string().min(2),
  address: z.string().min(2),
  city: z.string().min(2),
  zone: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  geofenceRadius: z.number().int().min(50).max(2000),
});

const bulkSchema = z.object({
  sites: z.array(createSiteSchema).min(1),
});

export async function POST(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();

    if (Array.isArray(body.sites)) {
      const parsed = bulkSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
      }
      const created = await prisma.site.createMany({ data: parsed.data.sites });
      await prisma.auditLog.create({
        data: {
          actor: "Super Admin (NBH)",
          action: "BULK_IMPORT_SITES",
          entityType: "Site",
          entityId: "bulk",
          details: `Imported ${created.count} societies via CSV`,
        },
      });
      return NextResponse.json({ count: created.count }, { status: 201 });
    }

    const parsed = createSiteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const site = await prisma.site.create({ data: parsed.data });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "ADD_SITE",
        entityType: "Site",
        entityId: site.id,
        details: `Added society ${site.name} (${site.city})`,
      },
    });
    return NextResponse.json(site, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to save site(s)" }, { status: 500 });
  }
}
