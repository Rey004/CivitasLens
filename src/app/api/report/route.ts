import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { generateTrackingRef } from "@/lib/utils/tracking";
import { clusterReport } from "@/lib/geo/cluster";
import { z } from "zod";

const ReportSubmitSchema = z.object({
  originalText: z.string().min(1),
  originalLanguage: z.string().default("en"),
  translatedText: z.string().nullable().optional(),
  category: z.string(),
  subcategory: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  structuredDescription: z.string(),
  structuredDescriptionHi: z.string().nullable().optional(),
  structuredDescriptionMr: z.string().nullable().optional(),
  citizenVoiceSummary: z.string().nullable().optional(),
  locationText: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  address: z.string().nullable().optional(),
  durationText: z.string().nullable().optional(),
  severity: z.number().int().min(1).max(5).default(3),
  urgencyReason: z.string().nullable().optional(),
  sentiment: z.string().nullable().optional(),
  emotionTags: z.array(z.string()).default([]),
  emotionIntensity: z.string().nullable().optional(),
  abusiveLanguage: z.boolean().default(false),
  escalationFlag: z.boolean().default(false),
  toneRewriteNote: z.string().nullable().optional(),
  safetyRisk: z.boolean().default(false),
  needsManualReview: z.boolean().default(false),
  photoUrls: z.array(z.string()).default([]),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = ReportSubmitSchema.parse(body);

    const trackingRef = await generateTrackingRef();

    const report = await prisma.report.create({
      data: {
        trackingRef,
        originalText: data.originalText,
        originalLanguage: data.originalLanguage,
        translatedText: data.translatedText ?? null,
        category: data.category,
        subcategory: data.subcategory ?? null,
        summary: data.summary ?? null,
        structuredDescription: data.structuredDescription,
        structuredDescriptionHi: data.structuredDescriptionHi ?? null,
        structuredDescriptionMr: data.structuredDescriptionMr ?? null,
        citizenVoiceSummary: data.citizenVoiceSummary ?? null,
        locationText: data.locationText ?? null,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        address: data.address ?? null,
        durationText: data.durationText ?? null,
        severity: data.severity,
        urgencyReason: data.urgencyReason ?? null,
        sentiment: data.sentiment ?? null,
        emotionTags: JSON.stringify(data.emotionTags),
        emotionIntensity: data.emotionIntensity ?? null,
        abusiveLanguage: data.abusiveLanguage,
        escalationFlag: data.escalationFlag,
        toneRewriteNote: data.toneRewriteNote ?? null,
        safetyRisk: data.safetyRisk,
        needsManualReview: data.needsManualReview,
        status: "RECEIVED",
        photoUrls: JSON.stringify(data.photoUrls),
      },
    });

    // Create initial status update
    await prisma.statusUpdate.create({
      data: {
        reportId: report.id,
        status: "RECEIVED",
        note: "Thank you for your report",
      },
    });

    // Attempt clustering (non-blocking — don't fail the report if clustering fails)
    try {
      await clusterReport({
        id: report.id,
        category: report.category,
        lat: report.lat,
        lng: report.lng,
        severity: report.severity,
        escalationFlag: report.escalationFlag,
        structuredDescription: report.structuredDescription,
        citizenVoiceSummary: report.citizenVoiceSummary || "",
        safetyRisk: report.safetyRisk,
        locationText: report.locationText,
        durationText: report.durationText,
        createdAt: report.createdAt,
      });
    } catch (e) {
      console.warn("[Report] Clustering failed:", e);
    }

    return NextResponse.json({
      success: true,
      data: {
        id: report.id,
        trackingRef: report.trackingRef,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error("[Report API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const reports = await prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        statusUpdates: { orderBy: { createdAt: "desc" }, take: 1 },
        cluster: true,
      },
    });

    const formatted = reports.map((r) => ({
      ...r,
      emotionTags: JSON.parse(r.emotionTags),
      photoUrls: JSON.parse(r.photoUrls),
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    console.error("[Report API] GET Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
