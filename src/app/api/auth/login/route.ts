import { NextResponse } from "next/server";

const ADMIN_ACCOUNTS: Record<string, string> = {
  "bhargav.s@nobroker.in": "NBH@123***",
  "md.akheeb@nobroker.in": "NBH@123***",
};

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  ADMIN_ACCOUNTS[process.env.ADMIN_EMAIL.trim().toLowerCase()] =
    process.env.ADMIN_PASSWORD;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 }
    );
  }

  const expectedPassword = ADMIN_ACCOUNTS[email];
  if (!expectedPassword || expectedPassword !== password) {
    return NextResponse.json(
      { error: "Invalid Super Admin email or password" },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("nbh_admin_session", "authenticated", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("nbh_admin_session");
  return res;
}
