import { NextRequest, NextResponse } from "next/server";
import {
  fetchElevationData,
  type GEEConfig,
} from "@/lib/terrain/gee-fetcher";
import {
  generateTerrainModel,
  type GenerationParams,
  type OutputFormat,
} from "@/lib/terrain/pipeline";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      bbox,
      cellSizeM,
      zScale,
      autoZScale,
      targetHeightMm,
      format,
      addBottomFace,
      addSideWalls,
      baseElevationM,
    } = body;

    if (
      !bbox ||
      bbox.south === undefined ||
      bbox.west === undefined ||
      bbox.north === undefined ||
      bbox.east === undefined
    ) {
      return NextResponse.json(
        { error: "Bounding box (south, west, north, east) is required" },
        { status: 400 }
      );
    }

    if (!cellSizeM || cellSizeM <= 0) {
      return NextResponse.json(
        { error: "Cell size must be a positive number" },
        { status: 400 }
      );
    }

    if (!format || !["stl", "glb"].includes(format)) {
      return NextResponse.json(
        { error: "Format must be 'stl' or 'glb'" },
        { status: 400 }
      );
    }

    const privateKey = process.env.GOOGLE_EE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const clientEmail = process.env.GOOGLE_EE_CLIENT_EMAIL;

    if (!privateKey || !clientEmail) {
      return NextResponse.json(
        { error: "Google Earth Engine credentials not configured. Set GOOGLE_EE_PRIVATE_KEY and GOOGLE_EE_CLIENT_EMAIL environment variables." },
        { status: 500 }
      );
    }

    const geeConfig: GEEConfig = { privateKey, clientEmail };

    const elevationData = await fetchElevationData(bbox, cellSizeM, geeConfig);

    const params: GenerationParams = {
      bbox,
      cellSizeM,
      zScale: zScale ?? 1,
      autoZScale: autoZScale ?? false,
      targetHeightMm: targetHeightMm ?? 100,
      format: format as OutputFormat,
      addBottomFace: addBottomFace ?? true,
      addSideWalls: addSideWalls ?? true,
      baseElevationM: baseElevationM ?? 0,
    };

    const result = await generateTerrainModel(elevationData, params);

    return new NextResponse(result.buffer, {
      headers: {
        "Content-Type":
          result.format === "glb"
            ? "model/gltf-binary"
            : "application/octet-stream",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "X-Vertex-Count": result.vertexCount.toString(),
        "X-Face-Count": result.faceCount.toString(),
      },
    });
  } catch (error) {
    console.error("Generation error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}