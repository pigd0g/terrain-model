export interface ElevationGrid {
  data: Float64Array;
  cols: number;
  rows: number;
  cellSizeM: number;
  minX: number;
  minY: number;
  nodataValue: number;
}

export function applyZScale(grid: ElevationGrid, zScale: number): ElevationGrid {
  const scaled = new Float64Array(grid.data.length);
  for (let i = 0; i < grid.data.length; i++) {
    const v = grid.data[i];
    scaled[i] = isNaN(v) ? v : v * zScale;
  }
  return { ...grid, data: scaled };
}

export function computeAutoZScale(
  grid: ElevationGrid,
  targetHeightMm: number
): number {
  let minElev = Infinity;
  let maxElev = -Infinity;
  for (let i = 0; i < grid.data.length; i++) {
    const v = grid.data[i];
    if (!isNaN(v)) {
      if (v < minElev) minElev = v;
      if (v > maxElev) maxElev = v;
    }
  }
  if (maxElev === minElev) return 1;
  const elevRangeM = maxElev - minElev;
  return targetHeightMm / elevRangeM;
}

export function fillHoles(grid: ElevationGrid, maxIterations: number = 10): ElevationGrid {
  const data = Float64Array.from(grid.data);
  const { cols, rows } = grid;
  let changed = true;
  let iteration = 0;

  while (changed && iteration < maxIterations) {
    changed = false;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const idx = j * cols + i;
        if (!isNaN(data[idx])) continue;

        const neighbors: number[] = [];
        if (i > 0 && !isNaN(data[idx - 1])) neighbors.push(data[idx - 1]);
        if (i < cols - 1 && !isNaN(data[idx + 1])) neighbors.push(data[idx + 1]);
        if (j > 0 && !isNaN(data[idx - cols])) neighbors.push(data[idx - cols]);
        if (j < rows - 1 && !isNaN(data[idx + cols])) neighbors.push(data[idx + cols]);

        if (neighbors.length > 0) {
          const avg = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
          data[idx] = avg;
          changed = true;
        }
      }
    }
    iteration++;
  }

  return { ...grid, data };
}

export function cleanUpDiags(grid: ElevationGrid): ElevationGrid {
  const data = Float64Array.from(grid.data);
  const { cols, rows } = grid;

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;

      const aNaN = isNaN(data[a]);
      const bNaN = isNaN(data[b]);
      const cNaN = isNaN(data[c]);
      const dNaN = isNaN(data[d]);

      if (aNaN && dNaN && !bNaN && !cNaN) {
        data[a] = (data[b] + data[c]) / 2;
      } else if (bNaN && cNaN && !aNaN && !dNaN) {
        data[b] = (data[a] + data[d]) / 2;
      }
    }
  }

  return { ...grid, data };
}

export function replaceNoData(grid: ElevationGrid): ElevationGrid {
  const data = Float64Array.from(grid.data);
  for (let i = 0; i < data.length; i++) {
    if (grid.nodataValue !== undefined && data[i] === grid.nodataValue) {
      data[i] = NaN;
    }
  }
  return { ...grid, data, nodataValue: NaN };
}

export function getElevationRange(grid: ElevationGrid): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < grid.data.length; i++) {
    const v = grid.data[i];
    if (!isNaN(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return { min, max };
}