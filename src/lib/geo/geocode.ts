export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<string | null> {
  const userAgent = process.env.NOMINATIM_USER_AGENT || "civitas-lens/1.0";

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        headers: {
          "User-Agent": userAgent,
        },
      }
    );

    if (!response.ok) {
      console.warn(`[Geocode] Nominatim returned ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data.display_name || null;
  } catch (error) {
    console.warn("[Geocode] Reverse geocoding failed:", error);
    return null;
  }
}
