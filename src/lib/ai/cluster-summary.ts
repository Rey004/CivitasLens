import { generateJson } from "./llm";
import { ClusterSummarySchema, type ClusterSummaryResult } from "./schemas";

const CLUSTER_SUMMARY_PROMPT = `You generate concise summaries for incident clusters in Civitas Lens, a civic reporting system.

Given a list of citizen reports about the same area and issue type, produce a single-paragraph summary that:
1. States the total number of reports
2. Identifies the common issue and location
3. Notes the time span
4. Highlights key safety concerns if any
5. Mentions if accident risk has been reported
6. Is written in professional English suitable for authorities

Example: "7 reports of a large pothole near Sitabuldi Square over 3 weeks; 3 mention accident risk. Multiple citizens report the pothole is growing larger and no previous action has been taken."`;

export async function generateClusterSummary(
  reports: Array<{
    structuredDescription: string;
    citizenVoiceSummary: string;
    severity: number;
    safetyRisk: boolean;
    locationText: string | null;
    durationText: string | null;
    createdAt: string;
  }>
): Promise<ClusterSummaryResult> {
  const userPrompt = `Reports in this cluster (${reports.length} total):

${reports
  .map(
    (r, i) =>
      `Report ${i + 1}: ${r.structuredDescription}
  Location: ${r.locationText || "unspecified"}
  Duration: ${r.durationText || "unspecified"}
  Severity: ${r.severity}/5
  Safety risk: ${r.safetyRisk}
  Date: ${r.createdAt}`
  )
  .join("\n\n")}

Generate a concise cluster summary.`;

  return generateJson(CLUSTER_SUMMARY_PROMPT, userPrompt, ClusterSummarySchema, {
    temperature: 0.3,
  });
}
