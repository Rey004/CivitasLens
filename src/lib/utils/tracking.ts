import { prisma } from "@/lib/db/prisma";

/**
 * Generate tracking reference: CL-YYYY-<CITYCODE>-<5-digit sequence>
 * e.g., CL-2026-NGP-00421
 */
export async function generateTrackingRef(): Promise<string> {
  const year = new Date().getFullYear();
  const cityCode = process.env.CITY_CODE || "NGP";

  // Count existing reports this year for sequence
  const count = await prisma.report.count({
    where: {
      createdAt: {
        gte: new Date(`${year}-01-01T00:00:00.000Z`),
      },
    },
  });

  const sequence = String(count + 1).padStart(5, "0");
  return `CL-${year}-${cityCode}-${sequence}`;
}
