import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const reviewSchema = z.object({
  id: z.string(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().optional(),
});

export async function PATCH(req: Request) {
  try {
    if (!(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { id, decision, rejectionReason } = parsed.data;
    if (decision === "REJECTED" && !rejectionReason) {
      return NextResponse.json(
        { error: "Rejection reason is required" },
        { status: 400 }
      );
    }

    const updated = await prisma.submission.update({
      where: { id },
      data: {
        status: decision,
        rejectionReason: decision === "REJECTED" ? rejectionReason : null,
        reviewedBy: "Super Admin (NBH)",
        reviewedAt: new Date(),
      },
      include: {
        site: true,
        executorLink: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actor: "Super Admin (NBH)",
        action: decision === "APPROVED" ? "APPROVE_SUBMISSION" : "REJECT_SUBMISSION",
        entityType: "Submission",
        entityId: updated.id,
        details:
          decision === "APPROVED"
            ? `Approved execution by ${updated.executorLink.executorName} (${updated.site?.name ?? updated.assetIdentifier ?? "Unit"})`
            : `Rejected execution by ${updated.executorLink.executorName}: ${rejectionReason}`,
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to review submission" }, { status: 500 });
  }
}
