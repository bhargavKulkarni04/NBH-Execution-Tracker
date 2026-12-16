import React from "react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#18181B]">Audit Log</h1>
        <p className="text-sm text-[#52525B]">
          Immutable trail of all Super Admin actions, credit changes, link revocations, and manual overrides.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Entity</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3 px-4 font-mono-tabular text-[#52525B] whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#18181B]">{log.actor}</td>
                  <td className="py-3 px-3">
                    <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-[#F4F4F5] border border-[#E4E4E7] text-[#18181B]">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#52525B]">{log.entityType}</td>
                  <td className="py-3 px-4 text-[#18181B]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
