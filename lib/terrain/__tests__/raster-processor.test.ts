import { describe, it, expect } from "vitest";
import {
  applyZScale,
  computeAutoZScale,
  fillHoles,
  cleanUpDiags,
  replaceNoData,
  getElevationRange,
  type ElevationGrid,
} from "../raster-processor";

function makeGrid(
  data: number[],
  cols: number,
  rows: number,
  nodataValue: number = -9999
): ElevationGrid {
  return {
    data: new Float64Array(data),
    cols,
    rows,
    cellSizeM: 30,
    minX: 0,
    minY: 0,
    nodataValue,
  };
}

describe("applyZScale", () => {
  it("multiplies all non-NaN values by zScale", () => {
    const grid = makeGrid([100, 200, 300], 3, 1);
    const result = applyZScale(grid, 2);
    expect(result.data[0]).toBe(200);
    expect(result.data[1]).toBe(400);
    expect(result.data[2]).toBe(600);
  });

  it("preserves NaN values", () => {
    const grid = makeGrid([100, NaN, 300], 3, 1);
    const result = applyZScale(grid, 3);
    expect(result.data[0]).toBe(300);
    expect(result.data[1]).toBeNaN();
    expect(result.data[2]).toBe(900);
  });
});

describe("computeAutoZScale", () => {
  it("computes z-scale for target height", () => {
    const grid = makeGrid([0, 50, 100], 3, 1);
    const zScale = computeAutoZScale(grid, 200);
    expect(zScale).toBe(2);
  });

  it("returns 1 when all elevations are the same", () => {
    const grid = makeGrid([50, 50, 50], 3, 1);
    const zScale = computeAutoZScale(grid, 100);
    expect(zScale).toBe(1);
  });
});

describe("fillHoles", () => {
  it("fills NaN cells surrounded by valid data", () => {
    const grid = makeGrid(
      [100, NaN, 100, 100, 200, 100, 100, 100, 100],
      3,
      3
    );
    const result = fillHoles(grid);
    const center = result.data[4];
    expect(center).not.toBeNaN();
    expect(center).toBeGreaterThan(0);
  });

  it("does not modify valid cells", () => {
    const grid = makeGrid([100, 200, 300], 3, 1);
    const result = fillHoles(grid);
    expect(result.data[0]).toBe(100);
    expect(result.data[1]).toBe(200);
    expect(result.data[2]).toBe(300);
  });
});

describe("cleanUpDiags", () => {
  it("fixes diagonal NaN patterns by filling one NaN", () => {
    const grid = makeGrid(
      [NaN, 100, 100, NaN],
      2,
      2
    );
    const result = cleanUpDiags(grid);
    const filledCount = Array.from(result.data).filter((v) => !isNaN(v)).length;
    expect(filledCount).toBe(3);
    expect(result.data[0]).not.toBeNaN();
    expect(result.data[0]).toBe(100);
  });

  it("does not modify grids without diagonal NaN patterns", () => {
    const grid = makeGrid([100, 100, 100, 100], 2, 2);
    const result = cleanUpDiags(grid);
    expect(Array.from(result.data)).toEqual([100, 100, 100, 100]);
  });
});

describe("replaceNoData", () => {
  it("replaces nodata values with NaN", () => {
    const grid = makeGrid([100, -9999, 300], 3, 1, -9999);
    const result = replaceNoData(grid);
    expect(result.data[0]).toBe(100);
    expect(result.data[1]).toBeNaN();
    expect(result.data[2]).toBe(300);
  });
});

describe("getElevationRange", () => {
  it("returns min and max of valid data", () => {
    const grid = makeGrid([100, NaN, 300, 200], 2, 2);
    const range = getElevationRange(grid);
    expect(range.min).toBe(100);
    expect(range.max).toBe(300);
  });

  it("handles all-NaN grid", () => {
    const grid = makeGrid([NaN, NaN], 2, 1);
    const range = getElevationRange(grid);
    expect(range.min).toBe(Infinity);
    expect(range.max).toBe(-Infinity);
  });
});