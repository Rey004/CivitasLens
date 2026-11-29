import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { parseStatusQuery, generateStatusResponse } from "@/lib/ai/status";
import { checkRateLimit } from "@/lib/utils/rateLimit";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`status:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }
  try {
    const body = await request.json();
    const { query } = body as { query: string };

    if (!query || query.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "Query is required" },
        { status: 400 }
      );
    }

    // Parse the citizen's query
    let parsed;
    try {
      parsed = await parseStatusQuery(query);
    } catch {
      // If AI parsing fails, try simple regex for tracking ref
      const refMatch = query.match(/CL-\d{4}-[A-Z]{3}-\d{5}/i);
      parsed = {
        trackingRef: refMatch ? refMatch[0].toUpperCase() : null,
        issueDescription: query,
        area: null,
        language: "en",
      };
    }

    let report;

    if (parsed.trackingRef) {
      // Direct lookup by tracking ref
      report = await prisma.report.findUnique({
        where: { trackingRef: parsed.trackingRef },
        include: {
          statusUpdates: { orderBy: { createdAt: "desc" } },
          cluster: true,
        },
      });
    }

    if (!report && (parsed.issueDescription || parsed.area)) {
      // Fuzzy match: search by area and category
      const where: Record<string, unknown> = {};
      if (parsed.area) {
        where.locationText = { contains: parsed.area };
      }
      const reports = await prisma.report.findMany({
        where: where as never,
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          statusUpdates: { orderBy: { createdAt: "desc" } },
          cluster: true,
        },
      });

      if (reports.length === 1) {
        report = reports[0];
      } else if (reports.length > 1) {
        // Return multiple matches for clarification
        return NextResponse.json({
          success: true,
          data: {
            multipleMatches: true,
            matches: reports.map((r) => ({
              trackingRef: r.trackingRef,
              category: r.category,
              locationText: r.locationText,
              status: r.status,
              createdAt: r.createdAt,
            })),
            message:
              parsed.language === "hi"
                ? "Kai reports mile hain. Kya aap apna tracking number bata sakte hain?"
                : parsed.language === "mr"
                ? "अनेक रिपोर्ट सापडले. कृपया तुमचा ट्रॅकिंग नंबर सांगा."
                : "Multiple reports found. Can you provide your tracking reference number?",
          },
        });
      }
    }

    if (!report) {
      const notFound =
        parsed.language === "hi"
          ? "Maaf kijiye, yeh report nahi mila. Kya aap apna tracking number check kar sakte hain?"
          : parsed.language === "mr"
          ? "क्षमा करा, हा रिपोर्ट सापडला नाही. कृपया तुमचा ट्रॅकिंग नंबर तपासा."
          : "Sorry, we couldn't find that report. Please check your tracking reference number.";

      return NextResponse.json({
        success: true,
        data: { response: notFound, found: false },
      });
    }

    // Generate AI response
    try {
      const statusResponse = await generateStatusResponse(parsed.language || "en", {
        trackingRef: report.trackingRef,
        status: report.status,
        category: report.category,
        locationText: report.locationText,
        structuredDescription: report.structuredDescription,
        createdAt: report.createdAt.toISOString(),
        clusterReportCount: report.cluster?.reportCount,
        lastStatusUpdate: report.statusUpdates[0]
          ? {
              status: report.statusUpdates[0].status,
              note: report.statusUpdates[0].note,
              createdAt: report.statusUpdates[0].createdAt.toISOString(),
            }
          : null,
      });

      return NextResponse.json({
        success: true,
        data: {
          response: statusResponse.response,
          found: true,
          report: {
            trackingRef: report.trackingRef,
            status: report.status,
            category: report.category,
            locationText: report.locationText,
            structuredDescription: report.structuredDescription,
            severity: report.severity,
            createdAt: report.createdAt,
            clusterReportCount: report.cluster?.reportCount || 1,
            statusUpdates: report.statusUpdates,
            photoUrls: JSON.parse(report.photoUrls),
          },
        },
      });
    } catch {
      // Fallback without AI response
      return NextResponse.json({
        success: true,
        data: {
          found: true,
          response: `Your report ${report.trackingRef} is currently: ${report.status.replace("_", " ")}`,
          report: {
            trackingRef: report.trackingRef,
            status: report.status,
            category: report.category,
            locationText: report.locationText,
            structuredDescription: report.structuredDescription,
            severity: report.severity,
            createdAt: report.createdAt,
            clusterReportCount: report.cluster?.reportCount || 1,
            statusUpdates: report.statusUpdates,
            photoUrls: JSON.parse(report.photoUrls),
          },
        },
      });
    }
  } catch (error) {
    console.error("[Status API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
