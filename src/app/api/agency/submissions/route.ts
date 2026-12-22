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
    const agencyId = cookieStore.get("nbh_agency_id")?.value;
    if (!agencyId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency || agency.status !== "ACTIVE") {
      return NextResponse.json({ error: "Agency not active" }, { status: 403 });
    }
    if (agency.accessLevel === "VIEW_ONLY") {
      return NextResponse.json({ error: "Your account is View Only." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const sub = await prisma.submission.findUnique({
      where: { id: parsed.data.id },
      include: { executorLink: { include: { allocation: true } } },
    });
    if (!sub || sub.executorLink.allocation.agencyId !== agencyId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updated = await prisma.submission.update({
      where: { id: sub.id },
      data: {
        status: parsed.data.decision,
        rejectionReason:
          parsed.data.decision === "REJECTED"
            ? parsed.data.rejectionReason || `Rejected by ${agency.name}`
            : null,
        reviewedBy: `Agency (${agency.name})`,
        reviewedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        actor: `Agency (${agency.name})`,
        action: parsed.data.decision === "APPROVED" ? "APPROVE_SUBMISSION" : "REJECT_SUBMISSION",
        entityType: "Submission",
        entityId: updated.id,
        details: `${parsed.data.decision} execution by ${sub.executorLink.executorName}`,
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to review submission" }, { status: 500 });
  }
}
