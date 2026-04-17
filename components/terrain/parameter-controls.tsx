"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { estimateMeshSize } from "@/lib/terrain/pipeline";
import type { BoundingBox } from "@/lib/terrain/coordinates";

export type OutputFormat = "stl" | "glb";

export interface TerrainParams {
  cellSizeM: number;
  zScale: number;
  autoZScale: boolean;
  targetHeightMm: number;
  format: OutputFormat;
  addBottomFace: boolean;
  addSideWalls: boolean;
  baseElevationM: number;
}

interface ParameterControlsProps {
  bbox: BoundingBox;
  params: TerrainParams;
  onParamsChange: (params: TerrainParams) => void;
  onGenerate: () => void;
  isGenerating: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ParameterControls({
  bbox,
  params,
  onParamsChange,
  onGenerate,
  isGenerating,
}: ParameterControlsProps) {
  const estimates = estimateMeshSize(bbox, params.cellSizeM);
  const isOverLimit = estimates.vertices > 25_000_000;

  const updateParam = <K extends keyof TerrainParams>(key: K, value: TerrainParams[K]) => {
    onParamsChange({ ...params, [key]: value });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Parameters</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cell-size">Cell Size (meters)</Label>
          <Input
            id="cell-size"
            type="number"
            min={1}
            max={1000}
            value={params.cellSizeM}
            onChange={(e) =>
              updateParam("cellSizeM", Math.max(1, parseFloat(e.target.value) || 30))
            }
          />
          <p className="text-xs text-muted-foreground">
            Native AW3D30 resolution is 30m. Lower = more detail, larger file.
          </p>
        </div>

        <Separator />

        <div className="space-y-2">
          <Label>Vertical Exaggeration (Z-Scale)</Label>
          <div className="flex items-center gap-3">
            <Slider
              value={[params.zScale]}
              min={0.1}
              max={10}
              step={0.1}
              onValueChange={([v]) => updateParam("zScale", v)}
              disabled={params.autoZScale}
              className="flex-1"
            />
            <Input
              type="number"
              min={0.1}
              max={100}
              step={0.1}
              value={params.zScale}
              onChange={(e) =>
                updateParam("zScale", Math.max(0.1, parseFloat(e.target.value) || 1))
              }
              disabled={params.autoZScale}
              className="w-20"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="auto-zscale"
              checked={params.autoZScale}
              onChange={(e) => updateParam("autoZScale", e.target.checked)}
              className="rounded"
            />
            <Label htmlFor="auto-zscale" className="text-sm cursor-pointer">
              Auto (target height)
            </Label>
            {params.autoZScale && (
              <Input
                type="number"
                min={1}
                max={10000}
                value={params.targetHeightMm}
                onChange={(e) =>
                  updateParam(
                    "targetHeightMm",
                    Math.max(1, parseFloat(e.target.value) || 100)
                  )
                }
                className="w-24 ml-2"
              />
            )}
            {params.autoZScale && <span className="text-xs text-muted-foreground">mm</span>}
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <Label>Output Format</Label>
          <div className="flex gap-2">
            <Button
              variant={params.format === "glb" ? "default" : "outline"}
              size="sm"
              onClick={() => updateParam("format", "glb")}
            >
              GLB
            </Button>
            <Button
              variant={params.format === "stl" ? "default" : "outline"}
              size="sm"
              onClick={() => updateParam("format", "stl")}
            >
              STL
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {params.format === "glb"
              ? "GLB includes vertex colors and normals for 3D viewers"
              : "STL is plain geometry, widely supported for 3D printing"}
          </p>
        </div>

        <Separator />

        <div className="space-y-1 text-sm">
          <p>
            Est. vertices: <span className="font-mono">{estimates.vertices.toLocaleString()}</span>
          </p>
          <p>
            Est. faces: <span className="font-mono">{estimates.faces.toLocaleString()}</span>
          </p>
          <p>
            Est. file size:{" "}
            <span className="font-mono">{formatBytes(estimates.estimatedBytes)}</span>
          </p>
          {isOverLimit && (
            <p className="text-destructive text-xs mt-1">
              Mesh exceeds 25M vertex limit. Reduce area or increase cell size.
            </p>
          )}
        </div>

        <Button
          className="w-full"
          onClick={onGenerate}
          disabled={isGenerating || isOverLimit}
        >
          {isGenerating ? "Generating..." : "Generate Terrain Model"}
        </Button>
      </CardContent>
    </Card>
  );
}