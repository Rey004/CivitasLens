import { NextRequest, NextResponse } from "next/server";
import { extractReport, createManualReviewReport } from "@/lib/ai/extract";
import { checkRateLimit } from "@/lib/utils/rateLimit";
import { z } from "zod";

const RequestSchema = z.object({
  transcript: z.string().min(1),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`extract:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }
  try {
    const body = await request.json();
    const { transcript, lat, lng } = RequestSchema.parse(body);

    const gps = lat != null && lng != null ? { lat, lng } : null;

    try {
      const result = await extractReport(transcript, gps);
      return NextResponse.json({ success: true, data: result });
    } catch (error) {
      console.error("[Extract API] LLM failed, falling back to manual review:", error);
      const fallback = createManualReviewReport(transcript);
      return NextResponse.json({
        success: true,
        data: { ...fallback, needsManualReview: true },
        warning: "AI extraction failed. Report sent to manual review.",
      });
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error("[Extract API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
