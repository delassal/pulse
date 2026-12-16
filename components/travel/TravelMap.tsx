"use client";

import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { MapControls } from "@/components/map/MapControls";
import { IDENTITY, fitBox, useMapView, type MapPoint, type Transform } from "@/components/map/useMapView";
import { MAP_HEIGHT, MAP_WIDTH, WORLD, type MapShape } from "@/components/map/world";
import { SEVERITY_COLOR, SOURCE_HOME, severityFor } from "@/lib/travel-meta";
import type { TravelCountry, TravelSourceId } from "@/types";

function focusTransform(shape: MapShape): Transform {
  const [[bx0, y0], [bx1, y1]] = shape.bounds;
  // Russia and Fiji wrap around the antimeridian; fall back to a sensible box.
  const wraps = bx1 - bx0 > MAP_WIDTH * 0.6;
  const x0 = wraps ? MAP_WIDTH * 0.55 : bx0;
  const x1 = wraps ? MAP_WIDTH * 0.98 : bx1;
  return fitBox([[x0, y0], [x1, y1]], 0.7, 6);
}

interface TravelMapProps {
  countries: TravelCountry[];
  view: TravelSourceId;
  selected: string | null;
  /** Bumped by the parent when the map should zoom to a country (list or search pick). */
  focus: { iso2: string; n: number } | null;
  /** Called with null when the ocean or a country without data is clicked. */
  onSelect: (iso2: string | null) => void;
  /** Details for the selected country, shown in a popup next to it. */
  popup?: ReactNode;
}

export function TravelMap({ countries, view, selected, focus, onSelect, popup }: TravelMapProps) {
  const { shapes, sphere, graticule } = WORLD;
  const {
    transform,
    setTransform,
    dragging,
    width,
    wrapperRef,
    svgRef,
    zoomBy,
    wasDragged,
    pointAt,
    popupStyle,
    pointerHandlers,
  } = useMapView();
  // Popup anchor in untransformed map units, so it follows zoom and pan.
  const [anchor, setAnchor] = useState<MapPoint | null>(null);

  useEffect(() => {
    if (!selected) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onSelect(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, onSelect]);

  const byKey = useMemo(() => {
    const map = new Map<string, TravelCountry>();
    for (const country of countries) {
      map.set(country.numeric ?? country.iso2, country);
    }
    return map;
  }, [countries]);

  const selectedKey = useMemo(() => {
    const country = countries.find((item) => item.iso2 === selected);
    return country ? (country.numeric ?? country.iso2) : null;
  }, [countries, selected]);

  // Zoom when the parent requests focus (adjusting state during render, no effect needed).
  const [handledFocus, setHandledFocus] = useState<number | null>(null);
  if (focus && focus.n !== handledFocus) {
    setHandledFocus(focus.n);
    const country = countries.find((item) => item.iso2 === focus.iso2);
    const key = country ? (country.numeric ?? country.iso2) : null;
    const shape = key ? shapes.find((item) => item.key === key) : null;
    if (shape) {
      setTransform(focusTransform(shape));
      const [[x0, y0], [x1, y1]] = shape.bounds;
      setAnchor({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
    } else {
      // Too small for the 110m atlas (e.g. Singapore): the popup sits at the top instead.
      setAnchor(null);
    }
  }

  function handleShapeClick(event: MouseEvent<SVGPathElement>, key: string) {
    const country = byKey.get(key);
    if (!country) return;
    // Stop the click from reaching the svg, which would clear the selection again.
    event.stopPropagation();
    if (wasDragged()) return;

    const point = pointAt(event);
    if (point) setAnchor(point);
    onSelect(country.iso2);
  }

  function handleBackgroundClick() {
    if (wasDragged()) return;
    onSelect(null);
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative overflow-hidden rounded-2xl" style={{ background: "var(--map-ocean)" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className={`block h-auto w-full touch-pan-y select-none ${transform.k > 1 ? "cursor-grab" : ""}`}
          role="img"
          aria-label="World map of travel advisories"
          {...pointerHandlers}
          onClick={handleBackgroundClick}
        >
          <g
            transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}
            style={{ transition: dragging ? "none" : "transform 350ms ease" }}
          >
            <path d={sphere} fill="var(--map-ocean)" />
            <path
              d={graticule}
              fill="none"
              stroke="var(--grid)"
              strokeWidth={0.4}
              vectorEffect="non-scaling-stroke"
            />
            {shapes.map((shape, index) => {
              const country = byKey.get(shape.key);
              // The issuing country has no advisory about itself, so it is marked in blue.
              const fill =
                shape.key === SOURCE_HOME[view]
                  ? "var(--map-home)"
                  : SEVERITY_COLOR[severityFor(country, view)];
              return (
                <path
                  key={`${shape.key}-${index}`}
                  d={shape.d}
                  fill={fill}
                  stroke="var(--map-edge)"
                  strokeWidth={0.5}
                  vectorEffect="non-scaling-stroke"
                  className={country ? "cursor-pointer transition-[fill] duration-200" : undefined}
                  onClick={(event) => handleShapeClick(event, shape.key)}
                >
                  {country ? <title>{country.name}</title> : null}
                </path>
              );
            })}
            {selectedKey
              ? shapes
                  .filter((shape) => shape.key === selectedKey)
                  .map((shape, index) => (
                    <path
                      key={`sel-${index}`}
                      d={shape.d}
                      fill="none"
                      stroke="var(--foreground)"
                      strokeWidth={1.6}
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />
                  ))
              : null}
          </g>
        </svg>

        <MapControls onZoom={zoomBy} onReset={() => setTransform(IDENTITY)} />
      </div>

      {selected && popup && width > 0 ? (
        <div role="dialog" aria-label="Country details" className="absolute z-20" style={popupStyle(anchor)}>
          {popup}
        </div>
      ) : null}
    </div>
  );
}
