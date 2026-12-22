import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/db";

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // Excludes 0/O, 1/I/L

function generateCode(prefix: string) {
  let suffix = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${prefix.toUpperCase()}-${suffix}`;
}

const schema = z.object({
  campaignId: z.string().min(1),
  prefix: z.string().min(2).max(4).regex(/^[A-Za-z0-9]+$/),
  count: z.number().int().min(1).max(500),
});

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    const agencyId = cookieStore.get("nbh_agency_id")?.value;
    if (!brandId && !agencyId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { campaignId, prefix, count } = parsed.data;

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { creativeCodes: true, allocations: true },
    });

    const isOwnerBrand = brandId && campaign?.brandId === brandId;
    const isAssignedAgency =
      agencyId && campaign?.allocations.some((a) => a.agencyId === agencyId);

    if (!campaign || (!isOwnerBrand && !isAssignedAgency)) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    if (brandId) {
      const b = await prisma.brand.findUnique({ where: { id: brandId } });
      if (b?.accessLevel === "VIEW_ONLY") {
        return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
      }
    } else if (agencyId) {
      const ag = await prisma.agency.findUnique({ where: { id: agencyId } });
      if (ag?.accessLevel === "VIEW_ONLY") {
        return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
      }
    }

    const remaining = campaign.totalTarget - campaign.creativeCodes.length;
    if (count > remaining) {
      return NextResponse.json(
        { error: `Only ${remaining} units left to issue for this campaign.` },
        { status: 400 }
      );
    }

    const existingSet = new Set(campaign.creativeCodes.map((c) => c.code));
    const newCodes: string[] = [];
    while (newCodes.length < count) {
      const candidate = generateCode(prefix);
      if (!existingSet.has(candidate)) {
        existingSet.add(candidate);
        newCodes.push(candidate);
      }
    }

    await prisma.creativeCode.createMany({
      data: newCodes.map((code) => ({
        campaignId: campaign.id,
        code,
        prefix: prefix.toUpperCase(),
        status: "ISSUED",
      })),
    });

    await prisma.auditLog.create({
      data: {
        actor: `Brand (${brandId})`,
        action: "GENERATE_CREATIVE_CODES",
        entityType: "Campaign",
        entityId: campaign.id,
        details: `Generated ${count} unique creative codes (${prefix.toUpperCase()}-*) for ${campaign.name}`,
      },
    });

    return NextResponse.json({ codes: newCodes }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to generate codes" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const cookieStore = await cookies();
    const brandId = cookieStore.get("nbh_brand_id")?.value;
    if (!brandId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const id = String(body.id ?? "");
    const code = await prisma.creativeCode.findUnique({
      where: { id },
      include: { campaign: true },
    });
    if (!code || code.campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (code.status === "USED") {
      return NextResponse.json({ error: "Cannot void a used code" }, { status: 400 });
    }

    const updated = await prisma.creativeCode.update({
      where: { id },
      data: { status: "VOID" },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to void code" }, { status: 500 });
  }
}
