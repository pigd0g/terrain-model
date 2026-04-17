import { describe, it, expect } from "vitest";
import { estimateMeshSize } from "../pipeline";

describe("estimateMeshSize", () => {
  it("estimates mesh size for a known bounding box", () => {
    const result = estimateMeshSize(
      { south: 39, west: -105, north: 40, east: -104 },
      30
    );
    expect(result.vertices).toBeGreaterThan(0);
    expect(result.faces).toBeGreaterThan(0);
    expect(result.estimatedBytes).toBeGreaterThan(0);
  });

  it("larger cell size produces smaller mesh", () => {
    const small = estimateMeshSize(
      { south: 39, west: -105, north: 40, east: -104 },
      30
    );
    const large = estimateMeshSize(
      { south: 39, west: -105, north: 40, east: -104 },
      100
    );
    expect(large.vertices).toBeLessThan(small.vertices);
    expect(large.faces).toBeLessThan(small.faces);
  });
});