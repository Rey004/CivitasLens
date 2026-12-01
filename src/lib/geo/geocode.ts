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

// Default city center (Nagpur) used when no coordinates or locality match exist
export const DEFAULT_CITY_COORDS = { lat: 21.1458, lng: 79.0882 };

// Fast local lookup for common Nagpur / Vidarbha localities (English + Hindi/Marathi)
const KNOWN_LOCALITIES: Array<{ keywords: string[]; lat: number; lng: number }> = [
  { keywords: ["sitabuldi", "सीताबर्डी", "सीताबाड़ी", "sitabardi"], lat: 21.1433, lng: 79.0827 },
  { keywords: ["dharampeth", "धरमपेठ"], lat: 21.1408, lng: 79.0626 },
  { keywords: ["manish nagar", "मनीष नगर"], lat: 21.0897, lng: 79.0677 },
  { keywords: ["sadar", "सदर"], lat: 21.1618, lng: 79.0785 },
  { keywords: ["ramdaspeth", "रामदासपेठ"], lat: 21.1355, lng: 79.0748 },
  { keywords: ["civil lines", "सिविल लाइंस"], lat: 21.1545, lng: 79.0672 },
  { keywords: ["laxmi nagar", "लक्ष्मी नगर"], lat: 21.1243, lng: 79.0558 },
  { keywords: ["wardhaman nagar", "वर्धमान नगर"], lat: 21.1512, lng: 79.1185 },
  { keywords: ["gandhibagh", "गांधीबाग"], lat: 21.1502, lng: 79.1045 },
  { keywords: ["itwari", "इतवारी"], lat: 21.1538, lng: 79.1072 },
  { keywords: ["ambazari", "अंबाझरी"], lat: 21.1305, lng: 79.0432 },
  { keywords: ["bajaj nagar", "बजाज नगर"], lat: 21.1275, lng: 79.0598 },
  { keywords: ["trimurti nagar", "त्रिमूर्ति नगर"], lat: 21.1165, lng: 79.0462 },
  { keywords: ["pratap nagar", "प्रताप नगर"], lat: 21.1135, lng: 79.0565 },
  { keywords: ["hingna", "हिंगणा"], lat: 21.1025, lng: 78.9955 },
  { keywords: ["wadi", "वाडी"], lat: 21.1585, lng: 79.0052 },
  { keywords: ["paratwada", "परतवाड़ा"], lat: 21.2986, lng: 77.5117 },
  { keywords: ["nagpur", "नागपुर"], lat: 21.1458, lng: 79.0882 },
];

export async function forwardGeocode(
  locationText: string | null | undefined
): Promise<{ lat: number; lng: number }> {
  if (locationText && locationText.trim()) {
    const normalized = locationText.trim().toLowerCase();

    for (const loc of KNOWN_LOCALITIES) {
      if (loc.keywords.some((kw) => normalized.includes(kw))) {
        return { lat: loc.lat, lng: loc.lng };
      }
    }

    const userAgent = process.env.NOMINATIM_USER_AGENT || "civitas-lens/1.0";
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          `${locationText.trim()}, Nagpur, India`
        )}&limit=1`,
        {
          headers: {
            "User-Agent": userAgent,
          },
        }
      );

      if (response.ok) {
        const results = await response.json();
        if (Array.isArray(results) && results.length > 0) {
          const lat = parseFloat(results[0].lat);
          const lng = parseFloat(results[0].lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return { lat, lng };
          }
        }
      }
    } catch (error) {
      console.warn("[Geocode] Forward geocoding failed:", error);
    }
  }

  return DEFAULT_CITY_COORDS;
}
