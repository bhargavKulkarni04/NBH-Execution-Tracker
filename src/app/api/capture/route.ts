import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token, imageDataUrl, gpsLat, gpsLng, gpsAccuracy, creativeCode } = body;

    if (!token || !imageDataUrl) {
      return NextResponse.json({ error: "Missing token or photo" }, { status: 400 });
    }

    const exec = await prisma.executorLink.findUnique({
      where: { token },
      include: { allocation: { include: { campaign: true } } },
    });

    if (!exec || !exec.isActive) {
      return NextResponse.json({ error: "Executor link is invalid or revoked" }, { status: 403 });
    }

    const campaign = exec.allocation.campaign;
    const phash = crypto.createHash("sha256").update(imageDataUrl.slice(0, 2000)).digest("hex").slice(0, 16);

    const flags: string[] = [];
    let status = "AUTO_APPROVED";
    let aiScore = 92;

    if (Number(gpsAccuracy) > 250) {
      flags.push(`Low GPS Accuracy (±${Math.round(Number(gpsAccuracy))}m)`);
      status = "FLAGGED";
      aiScore = 74;
    }

    if (creativeCode) {
      const codeRecord = await prisma.creativeCode.findUnique({
        where: { code: String(creativeCode).trim().toUpperCase() },
      });
      if (!codeRecord || codeRecord.campaignId !== campaign.id) {
        flags.push(`Unrecognized Code: ${creativeCode}`);
        status = "FLAGGED";
        aiScore = 60;
      } else if (codeRecord.status === "USED") {
        flags.push(`Duplicate Code Already Used: ${creativeCode}`);
        status = "FLAGGED";
        aiScore = 35;
      } else {
        await prisma.creativeCode.update({
          where: { id: codeRecord.id },
          data: { status: "USED" },
        });
      }
    }

    const submission = await prisma.submission.create({
      data: {
        campaignId: campaign.id,
        executorLinkId: exec.id,
        assetIdentifier: creativeCode ? String(creativeCode).trim().toUpperCase() : null,
        imageUrl: imageDataUrl,
        phash,
        gpsLat: Number(gpsLat) || 0,
        gpsLng: Number(gpsLng) || 0,
        gpsAccuracy: Number(gpsAccuracy) || 20,
        distanceMeters: 0,
        aiScore,
        aiFlags: JSON.stringify(flags),
        status,
      },
    });

    return NextResponse.json({ ok: true, submission }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Capture upload failed" }, { status: 500 });
  }
}
