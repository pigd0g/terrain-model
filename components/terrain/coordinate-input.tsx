"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BoundingBox } from "@/lib/terrain/coordinates";

interface CoordinateInputProps {
  bbox: BoundingBox;
  onBboxChange: (bbox: BoundingBox) => void;
}

export function CoordinateInput({ bbox, onBboxChange }: CoordinateInputProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1">
        <Label htmlFor="south" className="text-xs">
          South (lat)
        </Label>
        <Input
          id="south"
          type="number"
          step={0.001}
          min={-90}
          max={90}
          value={bbox.south}
          onChange={(e) =>
            onBboxChange({ ...bbox, south: parseFloat(e.target.value) || 0 })
          }
          className="h-8 text-sm"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="north" className="text-xs">
          North (lat)
        </Label>
        <Input
          id="north"
          type="number"
          step={0.001}
          min={-90}
          max={90}
          value={bbox.north}
          onChange={(e) =>
            onBboxChange({ ...bbox, north: parseFloat(e.target.value) || 0 })
          }
          className="h-8 text-sm"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="west" className="text-xs">
          West (lon)
        </Label>
        <Input
          id="west"
          type="number"
          step={0.001}
          min={-180}
          max={180}
          value={bbox.west}
          onChange={(e) =>
            onBboxChange({ ...bbox, west: parseFloat(e.target.value) || 0 })
          }
          className="h-8 text-sm"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="east" className="text-xs">
          East (lon)
        </Label>
        <Input
          id="east"
          type="number"
          step={0.001}
          min={-180}
          max={180}
          value={bbox.east}
          onChange={(e) =>
            onBboxChange({ ...bbox, east: parseFloat(e.target.value) || 0 })
          }
          className="h-8 text-sm"
        />
      </div>
    </div>
  );
}