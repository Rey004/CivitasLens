import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  try {
    const incidents = await prisma.incident.findMany({
      orderBy: { lastReportedAt: "desc" },
      include: {
        reports: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            trackingRef: true,
            originalText: true,
            structuredDescription: true,
            citizenVoiceSummary: true,
            category: true,
            severity: true,
            emotionTags: true,
            emotionIntensity: true,
            abusiveLanguage: true,
            escalationFlag: true,
            toneRewriteNote: true,
            locationText: true,
            status: true,
            photoUrls: true,
            createdAt: true,
          },
        },
      },
    });

    const formatted = incidents.map((inc) => ({
      ...inc,
      reports: inc.reports.map((r) => ({
        ...r,
        emotionTags: JSON.parse(r.emotionTags),
        photoUrls: JSON.parse(r.photoUrls),
      })),
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    console.error("[Clusters API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
