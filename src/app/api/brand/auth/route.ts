import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? "").trim();
    const password = String(body.password ?? "");

    if (!loginId || !password) {
      return NextResponse.json(
        { error: "Login ID and password are required" },
        { status: 400 }
      );
    }

    const brand = await prisma.brand.findFirst({
      where: {
        OR: [
          { loginId: { equals: loginId, mode: "insensitive" } },
          { contactEmail: { equals: loginId, mode: "insensitive" } },
        ],
      },
    });

    if (!brand || brand.loginPassword !== password) {
      return NextResponse.json(
        { error: "Invalid Brand Login ID or Password" },
        { status: 401 }
      );
    }

    if (brand.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Your Brand account is suspended. Contact NoBrokerHood Ops." },
        { status: 403 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      brand: { id: brand.id, name: brand.name },
    });

    res.cookies.set("nbh_brand_id", brand.id, {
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
  res.cookies.delete("nbh_brand_id");
  return res;
}
