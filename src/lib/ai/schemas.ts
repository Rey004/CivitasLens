import { z } from "zod";

// ============================================
// AI Extraction Schema
// ============================================
export const CategoryEnum = z.enum([
  "pothole",
  "road_damage",
  "garbage",
  "water_leak",
  "drainage",
  "streetlight",
  "unsafe_infrastructure",
  "other",
]);

export const EmotionIntensityEnum = z.enum(["low", "medium", "high"]);

export const ExtractionSchema = z.object({
  language: z.string().default("en").describe("Auto-detected ISO language code (e.g. en, hi, mr, ta, te, kn, ml, bn, gu, pa, or, ur, mixed)"),
  category: CategoryEnum.catch("other"),
  subcategory: z.string().nullable().optional().default(null).describe("More specific issue type within category"),
  locationText: z.string().nullable().optional().default(null).describe("Location mentioned by citizen, verbatim. null if not mentioned"),
  durationText: z.string().nullable().optional().default(null).describe("How long the issue has persisted, verbatim. null if not mentioned"),
  severity: z.number().int().min(1).max(5).default(3).describe("1=minor, 5=critical. Based on safety risk, people affected, duration, location sensitivity"),
  urgencyReason: z.string().nullable().optional().default(null).describe("Why this is urgent, based on citizen's words"),
  safetyRisk: z.boolean().default(false).describe("Whether the issue poses a safety/accident risk"),
  sentiment: z.string().nullable().optional().default(null).describe("Overall sentiment: angry, frustrated, concerned, neutral, etc."),
  emotionTags: z.array(z.string()).default([]).describe("List of emotions: anger, frustration, desperation, fear, etc."),
  emotionIntensity: EmotionIntensityEnum.catch("medium"),
  abusiveLanguage: z.boolean().default(false).describe("Whether original contains profanity, insults, or personal attacks"),
  escalationFlag: z.boolean().default(false).describe("True if threats of violence or self-harm detected"),
  toneRewriteNote: z.string().nullable().optional().default(null).describe("One line explaining what was neutralised in the rewrite"),
  structuredDescription: z.string().describe("Professional, calm, factual English description for authorities. No profanity."),
  structuredDescriptionHi: z.string().nullable().optional().default(null).describe("Hindi version of structured description, if input was Hindi/Hinglish"),
  structuredDescriptionMr: z.string().nullable().optional().default(null).describe("Marathi version of structured description, if input was Marathi"),
  citizenVoiceSummary: z.string().default("").describe("Brief summary preserving citizen's emotion and urgency, in their language style"),
  missingFields: z.array(z.string()).default([]).describe("Fields that couldn't be determined: location, duration, category, etc."),
});

export type ExtractionResult = z.infer<typeof ExtractionSchema>;

// ============================================
// Follow-up Schema
// ============================================
export const FollowUpSchema = z.object({
  question: z.string().nullable().describe("Next follow-up question in citizen's language. null if report is complete."),
  updatedReport: ExtractionSchema.partial(),
  isComplete: z.boolean().describe("Whether enough info is available (at minimum: category + location)"),
});

export type FollowUpResult = z.infer<typeof FollowUpSchema>;

// ============================================
// Status Query Schema
// ============================================
export const StatusQuerySchema = z.object({
  trackingRef: z.string().nullable().describe("Tracking reference extracted from query, e.g. CL-2026-NGP-00421"),
  issueDescription: z.string().nullable().describe("Description of the issue if no ref provided"),
  area: z.string().nullable().describe("Area/location mentioned"),
  language: z.string().default("en").describe("Language of the query"),
});

export type StatusQueryResult = z.infer<typeof StatusQuerySchema>;

// ============================================
// Cluster Summary Schema
// ============================================
export const ClusterSummarySchema = z.object({
  aiSummary: z.string().describe("One-paragraph summary of all reports in this cluster"),
});

export type ClusterSummaryResult = z.infer<typeof ClusterSummarySchema>;

// ============================================
// Status Response Schema
// ============================================
export const StatusResponseSchema = z.object({
  response: z.string().describe("Human-readable status response in the citizen's language"),
});

export type StatusResponseResult = z.infer<typeof StatusResponseSchema>;

// ============================================
// Report Status enum
// ============================================
export const ReportStatus = {
  RECEIVED: "RECEIVED",
  ACKNOWLEDGED: "ACKNOWLEDGED",
  IN_PROGRESS: "IN_PROGRESS",
  RESOLVED: "RESOLVED",
} as const;

export type ReportStatusType = (typeof ReportStatus)[keyof typeof ReportStatus];

// ============================================
// Category labels
// ============================================
export const categoryLabels: Record<string, string> = {
  pothole: "Pothole",
  road_damage: "Road Damage",
  garbage: "Garbage / Waste",
  water_leak: "Water Leak",
  drainage: "Drainage / Sewage",
  streetlight: "Streetlight",
  unsafe_infrastructure: "Unsafe Infrastructure",
  other: "Other",
};

export const categoryIcons: Record<string, string> = {
  pothole: "🕳️",
  road_damage: "🚧",
  garbage: "🗑️",
  water_leak: "💧",
  drainage: "🌊",
  streetlight: "💡",
  unsafe_infrastructure: "⚠️",
  other: "📋",
};

export const categoryDepartments: Record<string, string> = {
  pothole: "Roads & Highways",
  road_damage: "Roads & Highways",
  garbage: "Sanitation & Waste",
  water_leak: "Water Supply",
  drainage: "Drainage & Sewage",
  streetlight: "Street Lighting",
  unsafe_infrastructure: "Public Safety",
  other: "General Civic",
};
