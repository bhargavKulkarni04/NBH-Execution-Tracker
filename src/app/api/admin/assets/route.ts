import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const createAssetSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
});

export async function POST(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = createAssetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const asset = await prisma.assetType.create({ data: parsed.data });
    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: "ADD_ASSET_TYPE",
        entityType: "AssetType",
        entityId: asset.id,
        details: `Added OOH asset type "${asset.name}" (${asset.category})`,
      },
    });
    return NextResponse.json(asset, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Asset type already exists or invalid" }, { status: 400 });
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

    const asset = await prisma.assetType.findUnique({ where: { id } });
    if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const inUse = await prisma.campaign.count({ where: { assetType: asset.name } });
    if (inUse > 0) {
      return NextResponse.json(
        { error: "Cannot delete asset type currently used by campaigns" },
        { status: 400 }
      );
    }

    await prisma.assetType.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to delete asset type" }, { status: 500 });
  }
}
