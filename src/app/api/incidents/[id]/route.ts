import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const StatusUpdateSchema = z.object({
  status: z.enum(["ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED"]),
  note: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { status, note } = StatusUpdateSchema.parse(body);

    // Check incident exists
    const incident = await prisma.incident.findUnique({
      where: { id },
      include: { reports: true },
    });

    if (!incident) {
      // Fallback: allow updating an unclustered report directly by report ID
      const report = await prisma.report.findUnique({ where: { id } });
      if (!report) {
        return NextResponse.json(
          { success: false, error: "Incident or report not found" },
          { status: 404 }
        );
      }

      await prisma.report.update({
        where: { id: report.id },
        data: { status },
      });
      await prisma.statusUpdate.create({
        data: {
          reportId: report.id,
          status,
          note: note || `Status updated to ${status}`,
        },
      });

      return NextResponse.json({ success: true, isReportOnly: true });
    }

    // Update incident status
    await prisma.incident.update({
      where: { id },
      data: { status },
    });

    // Update all linked reports and create status updates
    for (const report of incident.reports) {
      await prisma.report.update({
        where: { id: report.id },
        data: { status },
      });
      await prisma.statusUpdate.create({
        data: {
          reportId: report.id,
          status,
          note: note || `Status updated to ${status}`,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error("[Incident Update API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const incident = await prisma.incident.findUnique({
      where: { id },
      include: {
        reports: {
          orderBy: { createdAt: "desc" },
          include: {
            statusUpdates: { orderBy: { createdAt: "desc" } },
          },
        },
      },
    });

    if (!incident) {
      return NextResponse.json(
        { success: false, error: "Incident not found" },
        { status: 404 }
      );
    }

    const formatted = {
      ...incident,
      reports: incident.reports.map((r) => ({
        ...r,
        emotionTags: JSON.parse(r.emotionTags),
        photoUrls: JSON.parse(r.photoUrls),
      })),
    };

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    console.error("[Incident GET API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
