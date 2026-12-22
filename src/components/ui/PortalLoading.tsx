import React from "react";

export function PortalLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between pb-4 border-b border-[#E4E4E7]">
        <div className="space-y-2">
          <div className="h-6 w-56 bg-[#F4F4F5] rounded" />
          <div className="h-3.5 w-80 bg-[#F4F4F5] rounded" />
        </div>
        <div className="h-8 w-32 bg-[#F4F4F5] rounded-md" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2">
            <div className="h-3 w-24 bg-[#F4F4F5] rounded" />
            <div className="h-7 w-16 bg-[#F4F4F5] rounded" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-xl border border-[#E4E4E7] bg-white" />
    </div>
  );
}
