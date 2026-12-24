import { NextResponse, after } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { claimCreativeCode } from "@/lib/tx-guards";

async function analyzePhotoWithGemini(
  imageDataUrl: string,
  assetType: string,
  campaignName: string,
  brandName: string
): Promise<{
  code: string | null;
  assetMatch: boolean;
  isScreenFraud: boolean;
  isIndoorMismatch: boolean;
  adVisible: boolean;
  plateNumber: string | null;
  confidence: number;
  notes: string;
  aiConfigured: boolean;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      code: null,
      assetMatch: true,
      isScreenFraud: false,
      isIndoorMismatch: false,
      adVisible: true,
      plateNumber: null,
      confidence: 65,
      notes: "GEMINI_API_KEY not set — queued for Ops review",
      aiConfigured: false,
    };
  }

  try {
    const base64Match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = base64Match?.[1] || "image/jpeg";
    const base64Data = base64Match?.[2] || imageDataUrl;

    const prompt = `You are the AI Proof Auditor for NoBrokerHood (NBH) OOH Execution Tracker.
NoBrokerHood is a hyperlocal & OOH advertising platform where Brands and Agencies run physical campaigns across Indian cities.
Field executors install branded creatives on physical OOH assets (such as Auto hoods, Cab headrests, Billboards, Buses, Trains, Shop boards, Lift posters, and Society gates).
Every printed creative carries a unique tracking code (format like ABC-123XYZ or SWI-MF8D58) so NBH can verify each physical unit 1-to-1 and block duplicate or fake claims.
Executors capture a live photo via their mobile link with a GPS Map Camera watermark burned at the bottom of the image.
Your job is to audit this live proof photo for Brand "${brandName}", Campaign "${campaignName}", Assigned Asset Type "${assetType}".

Perform these 6 checks strictly:
1. Unique Code OCR: Extract the printed unique tracking code on the physical ad/poster (format like ABC-123XYZ). Ignore all text inside the dark GPS watermark bar at the bottom. Return null if unreadable.
2. Asset Type Match: Does the photo actually show the assigned asset type ("${assetType}") installed in real life (not just a loose sheet on a table)?
3. Screen / Fake-Photo Fraud: Is this a photo of a laptop/phone screen or monitor instead of a real physical installation?
4. Indoor vs Outdoor Check: If "${assetType}" is an outdoor/transit asset (Auto, Cab, Bus, Billboard, Shop board), flag if the photo is clearly taken indoors (office ceiling, bedroom wall).
5. Visibility, Damage & Blur: Is the ad clearly visible, unobstructed, untorn, and not too blurry/dark?
6. Vehicle Number Plate OCR: If the asset is a vehicle (Auto, Cab, Bus) and a license plate is visible, extract it (e.g., KA01AB1234), otherwise null.

Score "confidence" (0-100) honestly:
- 85-100: Real installation of the assigned asset, ad clearly visible, code readable.
- 45-79: Real ad visible but blurry, partially obstructed, or code unreadable.
- 0-30: Wrong object (e.g. ceiling/wall/desk), screen-of-a-screen, or clearly fake.

Return ONLY valid JSON:
{"code":"EXTRACTED_CODE_OR_NULL","assetMatch":true,"isScreenFraud":false,"isIndoorMismatch":false,"adVisible":true,"plateNumber":null,"confidence":90,"notes":"brief 1-line summary"}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    if (!res.ok) {
      return {
        code: null,
        assetMatch: true,
        isScreenFraud: false,
        isIndoorMismatch: false,
        adVisible: true,
        plateNumber: null,
        confidence: 65,
        notes: "AI Vision request failed — queued for Ops review",
        aiConfigured: true,
      };
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText);
    const code =
      typeof parsed.code === "string" && parsed.code !== "null" && parsed.code.trim()
        ? parsed.code.trim().toUpperCase()
        : null;
    const plateNumber =
      typeof parsed.plateNumber === "string" &&
        parsed.plateNumber !== "null" &&
        parsed.plateNumber.trim()
        ? parsed.plateNumber.trim().toUpperCase().replace(/\s+/g, "")
        : null;

    return {
      code,
      assetMatch: parsed.assetMatch !== false,
      isScreenFraud: parsed.isScreenFraud === true,
      isIndoorMismatch: parsed.isIndoorMismatch === true,
      adVisible: parsed.adVisible !== false,
      plateNumber,
      confidence: Number.isFinite(Number(parsed.confidence))
        ? Math.max(0, Math.min(100, Math.round(Number(parsed.confidence))))
        : 50,
      notes: String(parsed.notes || ""),
      aiConfigured: true,
    };
  } catch {
    return {
      code: null,
      assetMatch: true,
      isScreenFraud: false,
      isIndoorMismatch: false,
      adVisible: true,
      plateNumber: null,
      confidence: 65,
      notes: "AI Vision parse error — queued for Ops review",
      aiConfigured: true,
    };
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token, imageDataUrl, gpsLat, gpsLng, gpsAccuracy, creativeCode } = body;

    if (!token || !imageDataUrl) {
      return NextResponse.json({ error: "Missing token or photo" }, { status: 400 });
    }

    const exec = await prisma.executorLink.findUnique({
      where: { token },
      include: {
        allocation: { include: { campaign: { include: { brand: true } } } },
        _count: { select: { submissions: true } },
      },
    });

    if (!exec || !exec.isActive) {
      return NextResponse.json({ error: "Executor link is invalid or revoked" }, { status: 403 });
    }

    if (exec._count.submissions >= exec.targetUnits) {
      return NextResponse.json(
        { error: `Target limit reached (${exec.targetUnits}/${exec.targetUnits} uploaded).` },
        { status: 403 }
      );
    }

    const campaign = exec.allocation.campaign;
    const phash = crypto.createHash("sha256").update(imageDataUrl.slice(0, 2000)).digest("hex").slice(0, 16);

    const existingDup = await prisma.submission.findFirst({
      where: { campaignId: campaign.id, phash },
    });

    const initialFlags: string[] = ["AI verification running in background..."];
    if (existingDup) initialFlags.push("Duplicate Image Hash Detected");
    if (Number(gpsAccuracy) > 250) {
      initialFlags.push(`Low GPS Accuracy (±${Math.round(Number(gpsAccuracy))}m)`);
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
        aiScore: 0,
        aiFlags: JSON.stringify(initialFlags),
        status: "FLAGGED",
      },
    });

    // Run Gemini Vision AI verification asynchronously after response (works on Vercel & Node)
    after(async () => {
      try {
        const flags: string[] = [];
        let status = "AUTO_APPROVED";
        let rejectionReason: string | null = null;
        let aiScore = 92;

        const aiResult = await analyzePhotoWithGemini(
          imageDataUrl,
          campaign.assetType,
          campaign.name,
          campaign.brand?.name ?? "NBH Partner"
        );

        const resolvedCode =
          aiResult.code ||
          (creativeCode ? String(creativeCode).trim().toUpperCase() : null);

        if (!aiResult.aiConfigured) {
          flags.push(aiResult.notes);
          status = "FLAGGED";
          aiScore = aiResult.confidence;
        } else {
          aiScore = aiResult.confidence;

          // 1. Hard Auto-Reject conditions (clear fraud / wrong subject)
          if (aiResult.isScreenFraud) {
            flags.push("Screen / Monitor Fraud Detected");
            status = "REJECTED";
            rejectionReason = "AI Auto-Rejected: Photo of a screen/monitor instead of real installation.";
          } else if (!aiResult.assetMatch && aiResult.isIndoorMismatch) {
            flags.push(`Asset Type Mismatch (Expected ${campaign.assetType})`);
            flags.push(`Indoor Environment Detected for ${campaign.assetType}`);
            status = "REJECTED";
            rejectionReason = `AI Auto-Rejected: ${aiResult.notes || `Expected outdoor ${campaign.assetType}`}`;
          } else {
            if (!aiResult.assetMatch) {
              flags.push(`Asset Type Mismatch (Expected ${campaign.assetType})`);
              status = "REJECTED";
              rejectionReason = `AI Auto-Rejected: Asset mismatch (expected ${campaign.assetType}).`;
            }
            if (aiResult.isIndoorMismatch) {
              flags.push(`Indoor Environment Detected for ${campaign.assetType}`);
              status = "REJECTED";
              rejectionReason = rejectionReason || `AI Auto-Rejected: Indoor environment detected for ${campaign.assetType}.`;
            }
            if (!aiResult.adVisible) {
              flags.push(`Ad not clearly visible: ${aiResult.notes}`);
              status = "REJECTED";
              rejectionReason = rejectionReason || `AI Auto-Rejected: ${aiResult.notes || "Ad not clearly visible."}`;
            }
            const campaignHasCodes =
              (await prisma.creativeCode.count({ where: { campaignId: campaign.id } })) > 0;
            if (campaignHasCodes && !resolvedCode) {
              flags.push("AI could not read unique code from poster");
              status = "REJECTED";
              rejectionReason = rejectionReason || "AI Auto-Rejected: Unique tracking code not readable.";
            }
            if (aiScore < 75 && status === "AUTO_APPROVED") {
              flags.push(`Low AI Confidence (${aiScore}%)`);
              status = "REJECTED";
              rejectionReason = `AI Auto-Rejected: Low AI confidence (${aiScore}%).`;
            }
          }

          if (aiResult.plateNumber) {
            const dupPlate = await prisma.submission.findFirst({
              where: {
                id: { not: submission.id },
                campaignId: campaign.id,
                aiFlags: { contains: aiResult.plateNumber },
              },
            });
            if (dupPlate) {
              flags.push(`Duplicate Vehicle Plate: ${aiResult.plateNumber}`);
              status = "REJECTED";
              rejectionReason = `AI Auto-Rejected: Duplicate vehicle plate ${aiResult.plateNumber}.`;
              aiScore = Math.min(aiScore, 20);
            } else {
              flags.push(`Plate OCR: ${aiResult.plateNumber}`);
            }
          }
          if (aiResult.notes) {
            flags.push(`AI Reason: ${aiResult.notes}`);
          }
        }

        if (existingDup) {
          flags.push("Duplicate Image Hash Detected");
          status = "REJECTED";
          rejectionReason = "Auto-Rejected: Duplicate photo already submitted.";
          aiScore = 10;
        }

        if (Number(gpsAccuracy) > 250 && status !== "REJECTED") {
          flags.push(`Low GPS Accuracy (±${Math.round(Number(gpsAccuracy))}m)`);
          status = "REJECTED";
          rejectionReason = `Auto-Rejected: Low GPS Accuracy (±${Math.round(Number(gpsAccuracy))}m).`;
        }

        if (resolvedCode) {
          const codeRecord = await prisma.creativeCode.findUnique({
            where: { code: resolvedCode },
          });
          if (!codeRecord || codeRecord.campaignId !== campaign.id) {
            flags.push(`Unrecognized Code: ${resolvedCode}`);
            status = "REJECTED";
            rejectionReason = rejectionReason || `Auto-Rejected: Unrecognized code ${resolvedCode}.`;
          } else if (codeRecord.status === "USED") {
            flags.push(`Duplicate Code Already Used: ${resolvedCode}`);
            status = "REJECTED";
            rejectionReason = `Auto-Rejected: Unique code ${resolvedCode} was already used.`;
            aiScore = Math.min(aiScore, 15);
          } else if (status !== "REJECTED") {
            const claimed = await claimCreativeCode(codeRecord.id);
            if (!claimed) {
              flags.push(`Duplicate Code Already Used: ${resolvedCode}`);
              status = "REJECTED";
              rejectionReason = `Auto-Rejected: Unique code ${resolvedCode} was already used.`;
              aiScore = Math.min(aiScore, 15);
            }
          }
        }

        await prisma.submission.update({
          where: { id: submission.id },
          data: {
            assetIdentifier: resolvedCode || aiResult.plateNumber,
            aiScore,
            aiFlags: JSON.stringify(flags),
            status,
            rejectionReason,
            reviewedBy: status === "AUTO_APPROVED" || status === "REJECTED" ? "AI Auditor (Gemini 2.5)" : null,
            reviewedAt: status === "AUTO_APPROVED" || status === "REJECTED" ? new Date() : null,
          },
        });
      } catch (bgErr) {
        console.error("Background AI audit error:", bgErr);
      }
    });

    return NextResponse.json({ ok: true, id: submission.id }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Capture upload failed" }, { status: 500 });
  }
}
