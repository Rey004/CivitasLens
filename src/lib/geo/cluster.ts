import { prisma } from "@/lib/db/prisma";
import { haversineDistance } from "./distance";
import {
  generateClusterSummary,
  buildFallbackClusterSummary,
} from "@/lib/ai/cluster-summary";
import { forwardGeocode } from "./geocode";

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

export async function clusterReport(
  report: ReportForClustering,
  options?: { skipAiSummary?: boolean }
): Promise<string> {
  let lat = report.lat;
  let lng = report.lng;

  // Always resolve coordinates so every report is assigned to a cluster
  if (lat == null || lng == null) {
    const resolved = await forwardGeocode(report.locationText);
    lat = resolved.lat;
    lng = resolved.lng;

    await prisma.report.update({
      where: { id: report.id },
      data: { lat, lng },
    });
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
      lat,
      lng,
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
        (incident.centroidLat * incident.reportCount + lat) / newReportCount;
      const newCentroidLng =
        (incident.centroidLng * incident.reportCount + lng) / newReportCount;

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
        const summary = options?.skipAiSummary
          ? buildFallbackClusterSummary(allReports)
          : await generateClusterSummary(allReports);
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
    const single = [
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
    const summary = options?.skipAiSummary
      ? buildFallbackClusterSummary(single)
      : await generateClusterSummary(single);
    aiSummary = summary.aiSummary;
  } catch (e) {
    console.warn("[Cluster] Failed to generate initial AI summary:", e);
  }

  const incident = await prisma.incident.create({
    data: {
      category: report.category,
      centroidLat: lat,
      centroidLng: lng,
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

/**
 * Ensures any reports with clusterId === null are assigned to a cluster.
 */
export async function clusterUnassignedReports(): Promise<number> {
  const unassigned = await prisma.report.findMany({
    where: { clusterId: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      category: true,
      lat: true,
      lng: true,
      severity: true,
      escalationFlag: true,
      structuredDescription: true,
      citizenVoiceSummary: true,
      safetyRisk: true,
      locationText: true,
      durationText: true,
      createdAt: true,
    },
  });

  for (const rep of unassigned) {
    try {
      await clusterReport(
        {
          ...rep,
          citizenVoiceSummary: rep.citizenVoiceSummary || "",
        },
        { skipAiSummary: true }
      );
    } catch (e) {
      console.warn(`[Cluster] Failed to backfill report ${rep.id}:`, e);
    }
  }

  return unassigned.length;
}
