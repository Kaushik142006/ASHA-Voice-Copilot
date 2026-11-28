import { describe, expect, it } from "vitest";
import { distanceKm, HEALTH_FACILITIES, nearestFacility } from "./facilities";
import { MOCK_VILLAGES } from "@/lib/db/schema";

describe("distanceKm", () => {
  it("is zero for the same point and ~111 km per degree of latitude", () => {
    expect(distanceKm({ lat: 18.5, lng: 73.8 }, { lat: 18.5, lng: 73.8 })).toBe(
      0,
    );
    expect(distanceKm({ lat: 18, lng: 74 }, { lat: 19, lng: 74 })).toBeCloseTo(
      111.2,
      0,
    );
  });
});

describe("nearestFacility", () => {
  it("finds the closest PHC for every demo village", () => {
    for (const v of MOCK_VILLAGES) {
      const n = nearestFacility({ lat: v.lat!, lng: v.lng! }, ["phc"]);
      expect(n?.facility.type).toBe("phc");
      const others = HEALTH_FACILITIES.filter((f) => f.type === "phc").map(
        (f) => distanceKm({ lat: v.lat!, lng: v.lng! }, f),
      );
      expect(n!.km).toBeCloseTo(Math.min(...others), 6);
    }
  });
  it("Shirur's nearest PHC is PHC Shirur; urgent referral goes to a CHC or hospital", () => {
    const shirur = MOCK_VILLAGES.find((v) => v.name === "Shirur")!;
    const p = { lat: shirur.lat!, lng: shirur.lng! };
    expect(nearestFacility(p, ["phc"])?.facility.id).toBe("phc-shirur");
    expect(["chc", "dh"]).toContain(
      nearestFacility(p, ["chc", "dh"])?.facility.type,
    );
  });
  it("returns null when no facility of that type exists", () => {
    expect(nearestFacility({ lat: 18, lng: 74 }, ["dh"], [])).toBeNull();
  });
});
