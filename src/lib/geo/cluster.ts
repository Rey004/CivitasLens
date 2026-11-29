import { prisma } from "@/lib/db/prisma";
import { haversineDistance } from "./distance";
import { generateClusterSummary } from "@/lib/ai/cluster-summary";

// Configurable constants
const CLUSTER_RADIUS_METERS = 150;
const CLUSTER_TIME_WINDOW_DAYS = 14;

interface ReportForClustering {
  id: string;
  category: string;
  lat: number | null;
  lng: number | null;
  severity: number;
  escalationFlag: boolean;
  structuredDescription: string;
  citizenVoiceSummary: string;
  safetyRisk: boolean;
  locationText: string | null;
  durationText: string | null;
  createdAt: Date;
}

// Compatible categories that can cluster together
const compatibleCategories: Record<string, string[]> = {
  pothole: ["pothole", "road_damage"],
  road_damage: ["pothole", "road_damage"],
  garbage: ["garbage"],
  water_leak: ["water_leak", "drainage"],
  drainage: ["drainage", "water_leak"],
  streetlight: ["streetlight"],
  unsafe_infrastructure: ["unsafe_infrastructure"],
  other: ["other"],
};

export async function clusterReport(report: ReportForClustering): Promise<string | null> {
  if (report.lat == null || report.lng == null) {
    return null; // Can't cluster without coordinates
  }

  const compatible = compatibleCategories[report.category] || [report.category];
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - CLUSTER_TIME_WINDOW_DAYS);

  // Find existing incidents with compatible category within time window
  const incidents = await prisma.incident.findMany({
    where: {
      category: { in: compatible },
      lastReportedAt: { gte: cutoffDate },
    },
    include: {
      reports: {
        select: {
          structuredDescription: true,
          citizenVoiceSummary: true,
          severity: true,
          safetyRisk: true,
          locationText: true,
          durationText: true,
          createdAt: true,
        },
      },
    },
  });

  // Check distance for each incident
  for (const incident of incidents) {
    const distance = haversineDistance(
      report.lat,
      report.lng,
      incident.centroidLat,
      incident.centroidLng
    );

    if (distance <= CLUSTER_RADIUS_METERS) {
      // Match found — attach to this incident
      const newReportCount = incident.reportCount + 1;
      const newMaxSeverity = Math.max(incident.maxSeverity, report.severity);
      const hasEscalation = incident.hasEscalation || report.escalationFlag;

      // Update centroid (weighted average)
      const newCentroidLat =
        (incident.centroidLat * incident.reportCount + report.lat) / newReportCount;
      const newCentroidLng =
        (incident.centroidLng * incident.reportCount + report.lng) / newReportCount;

      // Generate updated AI summary
      let aiSummary = incident.aiSummary;
      try {
        const allReports = [
          ...incident.reports.map((r) => ({
            ...r,
            citizenVoiceSummary: r.citizenVoiceSummary || "",
            createdAt: r.createdAt.toISOString(),
          })),
          {
            structuredDescription: report.structuredDescription,
            citizenVoiceSummary: report.citizenVoiceSummary || "",
            severity: report.severity,
            safetyRisk: report.safetyRisk,
            locationText: report.locationText,
            durationText: report.durationText,
            createdAt: report.createdAt.toISOString(),
          },
        ];
        const summary = await generateClusterSummary(allReports);
        aiSummary = summary.aiSummary;
      } catch (e) {
        console.warn("[Cluster] Failed to generate AI summary:", e);
      }

      await prisma.incident.update({
        where: { id: incident.id },
        data: {
          reportCount: newReportCount,
          maxSeverity: newMaxSeverity,
          hasEscalation,
          centroidLat: newCentroidLat,
          centroidLng: newCentroidLng,
          lastReportedAt: report.createdAt,
          aiSummary,
        },
      });

      // Attach report to cluster
      await prisma.report.update({
        where: { id: report.id },
        data: { clusterId: incident.id },
      });

      return incident.id;
    }
  }

  // No match — create a new Incident
  let aiSummary: string | null = null;
  try {
    const summary = await generateClusterSummary([
      {
        structuredDescription: report.structuredDescription,
        citizenVoiceSummary: report.citizenVoiceSummary || "",
        severity: report.severity,
        safetyRisk: report.safetyRisk,
        locationText: report.locationText,
        durationText: report.durationText,
        createdAt: report.createdAt.toISOString(),
      },
    ]);
    aiSummary = summary.aiSummary;
  } catch (e) {
    console.warn("[Cluster] Failed to generate initial AI summary:", e);
  }

  const incident = await prisma.incident.create({
    data: {
      category: report.category,
      centroidLat: report.lat,
      centroidLng: report.lng,
      reportCount: 1,
      maxSeverity: report.severity,
      hasEscalation: report.escalationFlag,
      firstReportedAt: report.createdAt,
      lastReportedAt: report.createdAt,
      aiSummary,
    },
  });

  await prisma.report.update({
    where: { id: report.id },
    data: { clusterId: incident.id },
  });

  return incident.id;
}
