import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { clusterUnassignedReports } from "@/lib/geo/cluster";

export async function GET() {
  try {
    // Ensure every report is assigned to a cluster
    const unassignedCount = await prisma.report.count({
      where: { clusterId: null },
    });
    if (unassignedCount > 0) {
      await clusterUnassignedReports();
    }

    const incidents = await prisma.incident.findMany({
      where: {
        reports: { some: {} },
      },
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
            subcategory: true,
            summary: true,
            severity: true,
            emotionTags: true,
            emotionIntensity: true,
            abusiveLanguage: true,
            escalationFlag: true,
            toneRewriteNote: true,
            locationText: true,
            lat: true,
            lng: true,
            status: true,
            photoUrls: true,
            createdAt: true,
          },
        },
      },
    });

    const formatted = incidents
      .filter((inc) => inc.reports.length > 0)
      .map((inc) => ({
        ...inc,
        reportCount: inc.reports.length,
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
