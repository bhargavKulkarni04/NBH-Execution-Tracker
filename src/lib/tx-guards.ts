import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Atomically claims an ISSUED CreativeCode so concurrent uploads cannot reuse the same code.
 */
export async function claimCreativeCode(codeId: string): Promise<boolean> {
  const res = await prisma.creativeCode.updateMany({
    where: { id: codeId, status: "ISSUED" },
    data: { status: "USED" },
  });
  return res.count === 1;
}

/**
 * Atomically deducts allocatedUnits inside a transaction only if sufficient units remain.
 */
export async function deductAllocationUnits(
  tx: Prisma.TransactionClient,
  allocationId: string,
  units: number
): Promise<boolean> {
  const res = await tx.agencyAllocation.updateMany({
    where: { id: allocationId, allocatedUnits: { gte: units } },
    data: { allocatedUnits: { decrement: units } },
  });
  return res.count === 1;
}
