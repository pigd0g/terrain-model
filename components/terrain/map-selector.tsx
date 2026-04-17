"use client";

import { useState, useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapSelectorProps {
  bbox: { south: number; west: number; north: number; east: number };
  onBboxChange: (bbox: { south: number; west: number; north: number; east: number }) => void;
}

export function MapSelector({ bbox, onBboxChange }: MapSelectorProps) {
  const mapRef = useRef<L.Map | null>(null);
  const rectangleRef = useRef<L.Rectangle | null>(null);
  const drawingRef = useRef(false);
  const startLatLngRef = useRef<L.LatLng | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"move" | "draw">("draw");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [40, -100],
      zoom: 4,
      minZoom: 2,
      maxZoom: 18,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const rectangle = L.rectangle(
      [
        [bbox.south, bbox.west],
        [bbox.north, bbox.east],
      ],
      { color: "#3b82f6", weight: 2, fillOpacity: 0.15 }
    ).addTo(map);

    mapRef.current = map;
    rectangleRef.current = rectangle;

    return () => {
      map.remove();
      mapRef.current = null;
      rectangleRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mode === "draw") {
      map.dragging.disable();
      map.getContainer().style.cursor = "crosshair";
    } else {
      map.dragging.enable();
      map.getContainer().style.cursor = "";
      drawingRef.current = false;
      startLatLngRef.current = null;
    }

    const onMouseDown = (e: L.LeafletMouseEvent) => {
      if (mode !== "draw") return;
      drawingRef.current = true;
      startLatLngRef.current = e.latlng;
    };

    const onMouseMove = (e: L.LeafletMouseEvent) => {
      if (!drawingRef.current || !startLatLngRef.current) return;
      const start = startLatLngRef.current;
      const bounds = L.latLngBounds(start, e.latlng);
      rectangleRef.current?.setBounds(bounds);
    };

    const onMouseUp = (e: L.LeafletMouseEvent) => {
      if (!drawingRef.current || !startLatLngRef.current) return;
      drawingRef.current = false;
      const start = startLatLngRef.current;
      const sw = [Math.min(start.lat, e.latlng.lat), Math.min(start.lng, e.latlng.lng)];
      const ne = [Math.max(start.lat, e.latlng.lat), Math.max(start.lng, e.latlng.lng)];
      onBboxChange({
        south: parseFloat(sw[0].toFixed(4)),
        west: parseFloat(sw[1].toFixed(4)),
        north: parseFloat(ne[0].toFixed(4)),
        east: parseFloat(ne[1].toFixed(4)),
      });
      startLatLngRef.current = null;
    };

    map.on("mousedown", onMouseDown);
    map.on("mousemove", onMouseMove);
    map.on("mouseup", onMouseUp);

    return () => {
      map.off("mousedown", onMouseDown);
      map.off("mousemove", onMouseMove);
      map.off("mouseup", onMouseUp);
    };
  }, [mode, onBboxChange]);

  useEffect(() => {
    if (!rectangleRef.current || !mapRef.current) return;
    const bounds = L.latLngBounds(
      [bbox.south, bbox.west],
      [bbox.north, bbox.east]
    );
    rectangleRef.current.setBounds(bounds);
  }, [bbox]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="w-full h-[400px] rounded-lg overflow-hidden border border-border"
      />
      <div className="absolute top-2 right-2 z-[1000] flex gap-1">
        <button
          onClick={() => setMode("draw")}
          className={`px-3 py-1.5 text-xs font-medium rounded-md shadow-md transition-colors ${
            mode === "draw"
              ? "bg-primary text-primary-foreground"
              : "bg-background text-foreground border border-border hover:bg-muted"
          }`}
        >
          Draw
        </button>
        <button
          onClick={() => setMode("move")}
          className={`px-3 py-1.5 text-xs font-medium rounded-md shadow-md transition-colors ${
            mode === "move"
              ? "bg-primary text-primary-foreground"
              : "bg-background text-foreground border border-border hover:bg-muted"
          }`}
        >
          Move
        </button>
      </div>
    </div>
  );
}