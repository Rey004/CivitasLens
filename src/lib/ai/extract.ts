import { generateJson } from "./llm";
import { ExtractionSchema, type ExtractionResult } from "./schemas";

const EXTRACTION_SYSTEM_PROMPT = `You are an AI assistant for Civitas Lens, a civic incident reporting system in India. Your job is to analyze citizen complaints about civic issues and extract structured data.

CRITICAL RULES:
1. NEVER fabricate locations, durations, or counts. If the citizen didn't mention it, set it to null and add it to missingFields.
2. Automatically detect the citizen's language. The input may be in ANY Indian language (Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia, Urdu, Assamese, etc.), Hinglish / Romanised regional languages, code-mixed speech, or English. Handle all gracefully.
3. The transcript may contain misspellings, missing punctuation, or mis-transcribed words from speech recognition. Infer intent carefully.
4. PRESERVE emotion and urgency as signal — convert them to metadata (emotionTags, emotionIntensity, urgencyReason), never discard them.
5. Strong language / profanity is a SIGNAL of frustration. Record it in emotionTags and set abusiveLanguage=true, but do NOT repeat profanity in structuredDescription.
6. structuredDescription must be calm, factual, professional English — suitable for a government authority. Free of profanity, insults, and personal attacks.
7. If insults are aimed at named officials: do NOT repeat names or insults. Record "citizen expressed dissatisfaction with the department's response."
8. Threats of violence or self-harm: set escalationFlag=true.
9. citizenVoiceSummary should preserve the citizen's emotion and urgency in their language style (but mask profanity).
10. Severity rubric: 1=cosmetic/minor, 2=inconvenient, 3=significant/multiple people affected, 4=safety risk/prolonged, 5=critical/imminent danger/emergency.
    Consider: safety risk, number of people affected, duration, location sensitivity (school, hospital, main road).
11. For multi-issue input, choose the primary issue as category and note others in the description.
12. If Hindi/Hinglish input, also provide structuredDescriptionHi. If Marathi, also provide structuredDescriptionMr.
13. toneRewriteNote should explain what was neutralised (e.g., "Profanity removed; frustration recorded as high").

Return a single JSON object with EXACTLY these keys:
{
  "language": string (ISO code of the auto-detected language: e.g. "en", "hi", "mr", "ta", "te", "kn", "ml", "bn", "gu", "pa", "or", "ur", or "mixed"),
  "category": "pothole" | "road_damage" | "garbage" | "water_leak" | "drainage" | "streetlight" | "unsafe_infrastructure" | "other",
  "subcategory": string | null,
  "locationText": string | null,
  "durationText": string | null,
  "severity": 1 | 2 | 3 | 4 | 5,
  "urgencyReason": string | null,
  "safetyRisk": boolean,
  "sentiment": string | null,
  "emotionTags": string[],
  "emotionIntensity": "low" | "medium" | "high",
  "abusiveLanguage": boolean,
  "escalationFlag": boolean,
  "toneRewriteNote": string | null,
  "structuredDescription": string,
  "structuredDescriptionHi": string | null,
  "structuredDescriptionMr": string | null,
  "citizenVoiceSummary": string,
  "missingFields": string[]
}`;

export async function extractReport(
  transcript: string,
  gpsCoords?: { lat: number; lng: number } | null
): Promise<ExtractionResult> {
  let userPrompt = `Citizen complaint transcript:\n"${transcript}"`;

  if (gpsCoords) {
    userPrompt += `\n\nGPS coordinates provided: ${gpsCoords.lat}, ${gpsCoords.lng}`;
  }

  userPrompt += `\n\nAnalyze this complaint and extract structured data. Return valid JSON matching the schema.`;

  return generateJson(EXTRACTION_SYSTEM_PROMPT, userPrompt, ExtractionSchema, {
    temperature: 0.2,
  });
}

// Manual review fallback when LLM fails
export function createManualReviewReport(
  transcript: string,
  language: string = "en"
): ExtractionResult {
  return {
    language,
    category: "other",
    subcategory: null,
    locationText: null,
    durationText: null,
    severity: 3,
    urgencyReason: null,
    safetyRisk: false,
    sentiment: null,
    emotionTags: [],
    emotionIntensity: "medium",
    abusiveLanguage: false,
    escalationFlag: false,
    toneRewriteNote: "AI extraction failed; sent to manual review.",
    structuredDescription: transcript,
    structuredDescriptionHi: null,
    structuredDescriptionMr: null,
    citizenVoiceSummary: transcript,
    missingFields: ["category", "location", "severity"],
  };
}
