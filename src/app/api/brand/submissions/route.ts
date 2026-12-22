import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";

const schema = z.object({
  id: z.string(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().optional(),
});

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
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const sub = await prisma.submission.findUnique({
      where: { id: parsed.data.id },
      include: { campaign: true },
    });
    if (!sub || sub.campaign.brandId !== brandId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updated = await prisma.submission.update({
      where: { id: sub.id },
      data: {
        status: parsed.data.decision,
        rejectionReason:
          parsed.data.decision === "REJECTED"
            ? parsed.data.rejectionReason || "Rejected by Brand"
            : null,
        reviewedBy: `Brand (${brandId})`,
        reviewedAt: new Date(),
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to review submission" }, { status: 500 });
  }
}
