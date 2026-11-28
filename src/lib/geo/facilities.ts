// Fictional referral network for the demo map: where an ASHA's village would send a woman.
// Locations are placed near the fictional villages; names are fictional. Not real facility data.
// Kept as reference data (not a DB table) so the map works in keyless mode too.

export type FacilityType = "phc" | "chc" | "dh";
export interface HealthFacility {
  id: string;
  name: string;
  type: FacilityType;
  lat: number;
  lng: number;
}

export const FACILITY_LABEL: Record<FacilityType, string> = {
  phc: "PHC",
  chc: "CHC",
  dh: "District hospital",
};

export const HEALTH_FACILITIES: HealthFacility[] = [
  {
    id: "phc-rampur",
    name: "PHC Rampur (fictional)",
    type: "phc",
    lat: 18.5352,
    lng: 73.8803,
  },
  {
    id: "phc-wadgaon",
    name: "PHC Wadgaon (fictional)",
    type: "phc",
    lat: 18.7004,
    lng: 73.7921,
  },
  {
    id: "phc-kanhur",
    name: "PHC Kanhur (fictional)",
    type: "phc",
    lat: 18.8402,
    lng: 74.0318,
  },
  {
    id: "phc-shirur",
    name: "PHC Shirur (fictional)",
    type: "phc",
    lat: 18.8105,
    lng: 74.3398,
  },
  {
    id: "chc-chakan",
    name: "CHC Chakan (fictional)",
    type: "chc",
    lat: 18.7601,
    lng: 73.8602,
  },
  {
    id: "dh-pune",
    name: "District Hospital (fictional)",
    type: "dh",
    lat: 18.5118,
    lng: 73.8612,
  },
];

/** Straight-line distance in km (haversine). Road distance is longer. */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Nearest facility of the given types, with its straight-line distance; null if none. */
export function nearestFacility(
  from: { lat: number; lng: number },
  types: FacilityType[],
  facilities: HealthFacility[] = HEALTH_FACILITIES,
): { facility: HealthFacility; km: number } | null {
  let best: { facility: HealthFacility; km: number } | null = null;
  for (const f of facilities) {
    if (!types.includes(f.type)) continue;
    const km = distanceKm(from, f);
    if (!best || km < best.km) best = { facility: f, km };
  }
  return best;
}
