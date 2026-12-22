import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Only NBH Super Admin can assign campaigns and credits." },
    { status: 403 }
  );
}
