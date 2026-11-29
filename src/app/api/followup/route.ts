import { NextRequest, NextResponse } from "next/server";
import { getFollowUp } from "@/lib/ai/followup";
import { checkRateLimit } from "@/lib/utils/rateLimit";
import { z } from "zod";

const RequestSchema = z.object({
  currentReport: z.record(z.unknown()),
  conversationHistory: z.array(
    z.object({
      role: z.enum(["citizen", "assistant"]),
      text: z.string(),
    })
  ),
  questionsAsked: z.number().int().min(0),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`followup:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }
  try {
    const body = await request.json();
    const { currentReport, conversationHistory, questionsAsked } = RequestSchema.parse(body);

    try {
      const result = await getFollowUp(currentReport, conversationHistory, questionsAsked);
      return NextResponse.json({ success: true, data: result });
    } catch (llmError) {
      console.warn("[FollowUp API] LLM failed, marking follow-up complete:", llmError);
      return NextResponse.json({
        success: true,
        data: {
          question: null,
          updatedReport: {},
          isComplete: true,
        },
      });
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    console.error("[FollowUp API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
