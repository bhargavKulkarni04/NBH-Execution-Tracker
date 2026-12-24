import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? "").trim();
    const password = String(body.password ?? "");

    if (!loginId || !password) {
      return NextResponse.json({ error: "Login ID and password required" }, { status: 400 });
    }

    const agency = await prisma.agency.findFirst({
      where: {
        OR: [
          { loginId: { equals: loginId, mode: "insensitive" } },
          { pocEmail: { equals: loginId, mode: "insensitive" } },
          { pocPhone: loginId },
        ],
      },
    });

    if (!agency || !agency.loginPassword || agency.loginPassword !== password) {
      return NextResponse.json({ error: "Invalid Agency credentials" }, { status: 401 });
    }

    if (agency.status !== "ACTIVE") {
      return NextResponse.json({ error: "Agency account is suspended" }, { status: 403 });
    }

    const res = NextResponse.json({ ok: true, agency: { id: agency.id, name: agency.name } });
    res.cookies.set("nbh_agency_id", agency.id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("nbh_agency_id");
  return res;
}
