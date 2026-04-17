import { describe, it, expect } from "vitest";
import {
  getUtmZone,
  latLonToUtm,
  arcDegreeInMeter,
  boundingBoxToUtm,
  estimateDimensions,
} from "../coordinates";

describe("getUtmZone", () => {
  it("returns zone 13 for longitude -105 (Denver)", () => {
    expect(getUtmZone(-105)).toBe(13);
  });

  it("returns zone 1 for longitude -180", () => {
    expect(getUtmZone(-180)).toBe(1);
  });

  it("returns zone 60 for longitude near 180", () => {
    expect(getUtmZone(179)).toBe(60);
  });

  it("returns zone 33 for longitude 0 (Greenwich)", () => {
    expect(getUtmZone(0)).toBe(31);
  });
});

describe("latLonToUtm", () => {
  it("converts Denver coordinates to UTM", () => {
    const result = latLonToUtm(39.7392, -104.9903);
    expect(result.zone).toBe(13);
    expect(result.x).toBeGreaterThan(0);
    expect(result.y).toBeGreaterThan(0);
  });

  it("produces meter-scale values", () => {
    const result = latLonToUtm(0, 0);
    expect(Math.abs(result.x)).toBeLessThan(1000000);
    expect(result.y).toBeCloseTo(0, -2);
  });
});

describe("arcDegreeInMeter", () => {
  it("returns ~111km per degree latitude at equator", () => {
    const { latDegree } = arcDegreeInMeter(0);
    expect(latDegree).toBeCloseTo(110574, -2);
  });

  it("returns decreasing longitude degrees at higher latitudes", () => {
    const equator = arcDegreeInMeter(0).lonDegree;
    const arctic = arcDegreeInMeter(60).lonDegree;
    expect(arctic).toBeLessThan(equator);
  });
});

describe("boundingBoxToUtm", () => {
  it("converts a bounding box to UTM bounds", () => {
    const result = boundingBoxToUtm({
      south: 39,
      west: -105,
      north: 40,
      east: -104,
    });
    expect(result.zone).toBe(13);
    expect(result.maxX).toBeGreaterThan(result.minX);
    expect(result.maxY).toBeGreaterThan(result.minY);
  });
});

describe("estimateDimensions", () => {
  it("estimates cell counts for a known area", () => {
    const dim = estimateDimensions(
      { south: 39, west: -105, north: 40, east: -104 },
      30
    );
    expect(dim.cols).toBeGreaterThan(0);
    expect(dim.rows).toBeGreaterThan(0);
    expect(dim.widthM).toBeGreaterThan(0);
    expect(dim.heightM).toBeGreaterThan(0);
  });

  it("larger cell size produces fewer cells", () => {
    const small = estimateDimensions(
      { south: 39, west: -105, north: 40, east: -104 },
      30
    );
    const large = estimateDimensions(
      { south: 39, west: -105, north: 40, east: -104 },
      100
    );
    expect(large.cols * large.rows).toBeLessThan(small.cols * small.rows);
  });
});