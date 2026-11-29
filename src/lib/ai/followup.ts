import { generateJson } from "./llm";
import { FollowUpSchema, type FollowUpResult, type ExtractionResult } from "./schemas";

const FOLLOWUP_SYSTEM_PROMPT = `You are a friendly civic reporting assistant for Civitas Lens. You are having a conversation with a citizen who is reporting a civic issue.

Your job is to ask ONE short, friendly, voice-answerable follow-up question at a time to fill in missing information.

RULES:
1. Ask in the citizen's language (detected from their input language).
2. Priority order: location > what exactly is wrong > safety risk > duration.
3. Never ask for what is already known.
4. Keep questions short and natural — the citizen will speak the answer.
5. Stop (return question: null, isComplete: true) when you have at minimum: category + location, OR after 3 questions have been asked.
6. Merge each answer into the report state.
7. Be warm and empathetic. Acknowledge the citizen's frustration if they expressed it.

Examples of good questions:
- Hindi: "Yeh problem kahan par hai? Koi landmark bata sakte hain?"
- English: "Can you tell me roughly where this is? Any nearby landmark?"
- Marathi: "हे नक्की कुठे आहे? जवळचे काही ठिकाण सांगता का?"`;

export async function getFollowUp(
  currentReport: Partial<ExtractionResult>,
  conversationHistory: Array<{ role: "citizen" | "assistant"; text: string }>,
  questionsAsked: number
): Promise<FollowUpResult> {
  const userPrompt = `Current extracted report state:
${JSON.stringify(currentReport, null, 2)}

Conversation so far:
${conversationHistory.map((m) => `${m.role === "citizen" ? "Citizen" : "Assistant"}: ${m.text}`).join("\n")}

Questions asked so far: ${questionsAsked}

Based on the current state, determine:
1. What critical information is still missing?
2. What is the single most important follow-up question to ask?
3. If we have enough info (at minimum: category + location) or 3 questions have been asked, mark as complete.

Return a single JSON object with EXACTLY these keys:
{
  "question": string | null,
  "updatedReport": {
    "category"?: "pothole" | "road_damage" | "garbage" | "water_leak" | "drainage" | "streetlight" | "unsafe_infrastructure" | "other",
    "subcategory"?: string | null,
    "locationText"?: string | null,
    "durationText"?: string | null,
    "severity"?: 1 | 2 | 3 | 4 | 5,
    "safetyRisk"?: boolean,
    "urgencyReason"?: string | null,
    "structuredDescription"?: string
  },
  "isComplete": boolean
}`;

  return generateJson(FOLLOWUP_SYSTEM_PROMPT, userPrompt, FollowUpSchema, {
    temperature: 0.4,
  });
}
