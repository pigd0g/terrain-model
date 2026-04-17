"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CoordinateInput } from "@/components/terrain/coordinate-input";
import {
  ParameterControls,
  type TerrainParams,
  type OutputFormat,
} from "@/components/terrain/parameter-controls";
import { toast } from "sonner";
import type { BoundingBox } from "@/lib/terrain/coordinates";

const MapSelector = dynamic(
  () =>
    import("@/components/terrain/map-selector").then(
      (mod) => mod.MapSelector
    ),
  { ssr: false }
);

const TerrainPreview = dynamic(
  () =>
    import("@/components/terrain/terrain-preview").then(
      (mod) => mod.TerrainPreview
    ),
  { ssr: false }
);

const DEFAULT_BBOX: BoundingBox = {
  south: 39.0,
  west: -105.5,
  north: 40.0,
  east: -104.5,
};

const DEFAULT_PARAMS: TerrainParams = {
  cellSizeM: 30,
  zScale: 2,
  autoZScale: false,
  targetHeightMm: 100,
  format: "glb" as OutputFormat,
  addBottomFace: true,
  addSideWalls: true,
  baseElevationM: 0,
};

export default function Home() {
  const [bbox, setBbox] = useState<BoundingBox>(DEFAULT_BBOX);
  const [params, setParams] = useState<TerrainParams>(DEFAULT_PARAMS);
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultData, setResultData] = useState<{
    buffer: ArrayBuffer;
    filename: string;
    format: OutputFormat;
    vertexCount: number;
    faceCount: number;
    fileSizeBytes: number;
  } | null>(null);
  const [previewData, setPreviewData] = useState<ArrayBuffer | null>(null);

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    setPreviewData(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bbox,
          cellSizeM: params.cellSizeM,
          zScale: params.zScale,
          autoZScale: params.autoZScale,
          targetHeightMm: params.targetHeightMm,
          format: params.format,
          addBottomFace: params.addBottomFace,
          addSideWalls: params.addSideWalls,
          baseElevationM: params.baseElevationM,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Generation failed");
      }

      const buffer = await response.arrayBuffer();
      const vertexCount = parseInt(
        response.headers.get("X-Vertex-Count") || "0"
      );
      const faceCount = parseInt(response.headers.get("X-Face-Count") || "0");

      const result = {
        buffer,
        filename: params.format === "glb" ? "terrain.glb" : "terrain.stl",
        format: params.format,
        vertexCount,
        faceCount,
        fileSizeBytes: buffer.byteLength,
      };

      setResultData(result);

      if (params.format === "glb") {
        setPreviewData(buffer);
      }

      toast.success("Terrain model generated successfully!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Generation failed"
      );
    } finally {
      setIsGenerating(false);
    }
  }, [bbox, params]);

  const handleDownload = useCallback(() => {
    if (!resultData) return;
    const blob = new Blob([resultData.buffer]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = resultData.filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [resultData]);

  const handleReset = useCallback(() => {
    setBbox(DEFAULT_BBOX);
    setParams(DEFAULT_PARAMS);
    setResultData(null);
    setPreviewData(null);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4">
        <h1 className="text-xl font-semibold tracking-tight">
          Terrain Model Generator
        </h1>
        <p className="text-sm text-muted-foreground">
          Generate 3D terrain models from JAXA ALOS AW3D30 elevation data
        </p>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Select Area</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-xs text-muted-foreground">
                  Click and drag on the map to define the bounding box
                </div>
                <MapSelector bbox={bbox} onBboxChange={setBbox} />
                <div className="space-y-2">
                  <Label className="text-sm">Coordinates (WGS84)</Label>
                  <CoordinateInput bbox={bbox} onBboxChange={setBbox} />
                </div>
              </CardContent>
            </Card>

            {resultData && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">3D Preview</CardTitle>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleDownload}>
                        Download {resultData.filename}
                      </Button>
                      <Button size="sm" variant="outline" onClick={handleReset}>
                        Reset
                      </Button>
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {resultData.vertexCount.toLocaleString()} vertices,{" "}
                    {resultData.faceCount.toLocaleString()} faces,{" "}
                    {(resultData.fileSizeBytes / 1024 / 1024).toFixed(1)} MB
                  </div>
                </CardHeader>
                <CardContent>
                  {previewData ? (
                    <TerrainPreview glbData={previewData} />
                  ) : (
                    <div className="h-[400px] flex items-center justify-center text-muted-foreground rounded-lg border border-border bg-muted/30">
                      Preview not available for STL format. Download the file
                      to view.
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-4">
            <ParameterControls
              bbox={bbox}
              params={params}
              onParamsChange={setParams}
              onGenerate={handleGenerate}
              isGenerating={isGenerating}
            />
          </div>
        </div>
      </main>
    </div>
  );
}