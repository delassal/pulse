"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MapControls } from "@/components/map/MapControls";
import { IDENTITY, fitBox, useMapView, type MapPoint, type Transform } from "@/components/map/useMapView";
import { MAP_HEIGHT, MAP_WIDTH, WORLD, projectPoint } from "@/components/map/world";

export interface FlightMapPlace {
  code: string;
  name: string;
  price: number;
  coordinates: [number, number];
  /** In a country with a full travel warning. */
  warning: boolean;
}

interface FlightMapProps {
  places: FlightMapPlace[];
  formatPrice: (price: number) => string;
  selected: string | null;
  onSelect: (code: string | null) => void;
  /** Details for the selected place, shown in a popup next to it. */
  popup?: ReactNode;
}

const MUNICH = projectPoint([11.58, 48.14]);
/** From cheap to expensive. */
const PRICE_COLORS = ["var(--accent)", "var(--sev-2)", "var(--sev-3)", "var(--sev-4)"];

// Sizes in screen pixels, whatever the zoom.
const DOT_RADIUS = 4.5;
const TOUCH_RADIUS = 11;
const LABEL_HEIGHT = 20;
const LABEL_GAP = 3;
/** Corner taken by the zoom buttons. */
const CONTROLS_WIDTH = 48;
const CONTROLS_HEIGHT = 124;
/** Map width from which labels also name the place. */
const NAMED_LABELS_FROM = 560;

/** Extra label width for the warning sign. */
const SIGN_WIDTH = 13;
/** Triangle around the origin: shape marks a warning, colour stays the price. */
const WARNING_SIGN = "M0 -6 L6 4.5 L-6 4.5 Z";

type Placed = FlightMapPlace & MapPoint;

function roundPrice(price: number) {
  const step = price < 200 ? 10 : price < 1000 ? 50 : 100;
  return Math.round(price / step) * step;
}

/** Limits that split the shown prices into four groups of about the same size. */
function priceLimits(prices: number[]) {
  const sorted = [...prices].sort((a, b) => a - b);
  const limits = [0.25, 0.5, 0.75].map((share) =>
    roundPrice(sorted[Math.floor(share * (sorted.length - 1))]),
  );
  return [...new Set(limits)].filter((limit) => limit < sorted[sorted.length - 1]);
}

function priceColor(price: number, limits: number[]) {
  const group = limits.findIndex((limit) => price <= limit);
  return PRICE_COLORS[group === -1 ? limits.length : group];
}

function fitPlaces(places: Placed[]): Transform {
  if (places.length === 0) return IDENTITY;
  const points: MapPoint[] = MUNICH ? [...places, MUNICH] : places;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return fitBox(
    [
      [Math.min(...xs), Math.min(...ys)],
      [Math.max(...xs), Math.max(...ys)],
    ],
    0.86,
    7,
  );
}

export function FlightMap({ places, formatPrice, selected, onSelect, popup }: FlightMapProps) {
  const placed = useMemo<Placed[]>(
    () =>
      places
        .flatMap((place) => {
          const point = projectPoint(place.coordinates);
          return point ? [{ ...place, ...point }] : [];
        })
        .sort((a, b) => a.price - b.price),
    [places],
  );
  const limits = useMemo(() => priceLimits(placed.map((place) => place.price)), [placed]);

  const {
    transform,
    setTransform,
    dragging,
    width,
    wrapperRef,
    svgRef,
    zoomBy,
    wasDragged,
    popupStyle,
    pointerHandlers,
  } = useMapView(fitPlaces(placed));

  // Other filters show other places: frame them (adjusting state during render, no effect needed).
  const [framed, setFramed] = useState(placed);
  if (framed !== placed) {
    setFramed(placed);
    setTransform(fitPlaces(placed));
  }

  useEffect(() => {
    if (!selected) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onSelect(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, onSelect]);

  /** Screen pixels per map unit. */
  const scale = (width / MAP_WIDTH) * transform.k;

  // Price labels for as many places as fit without overlapping, cheapest first.
  const labels = useMemo(() => {
    const named = width >= NAMED_LABELS_FROM;
    // The zoom buttons take the top right corner.
    const boxes = [{ left: width - CONTROLS_WIDTH, right: width, top: 0, bottom: CONTROLS_HEIGHT }];
    const result = new Map<string, { text: string; width: number }>();
    if (width === 0) return result;

    const unit = width / MAP_WIDTH;
    const candidates = [...placed].sort(
      (a, b) => Number(b.code === selected) - Number(a.code === selected),
    );
    for (const place of candidates) {
      const text = named ? `${place.name} ${formatPrice(place.price)}` : formatPrice(place.price);
      const labelWidth = text.length * 6.3 + 14 + (place.warning ? SIGN_WIDTH : 0);
      const x = (place.x * transform.k + transform.x) * unit;
      const y = (place.y * transform.k + transform.y) * unit;
      const box = {
        left: x - labelWidth / 2 - LABEL_GAP,
        right: x + labelWidth / 2 + LABEL_GAP,
        top: y - LABEL_HEIGHT / 2 - LABEL_GAP,
        bottom: y + LABEL_HEIGHT / 2 + LABEL_GAP,
      };
      if (box.left < 0 || box.right > width || box.top < 0 || box.bottom > MAP_HEIGHT * unit) continue;
      const overlaps = boxes.some(
        (other) =>
          box.left < other.right &&
          box.right > other.left &&
          box.top < other.bottom &&
          box.bottom > other.top,
      );
      if (overlaps) continue;
      boxes.push(box);
      result.set(place.code, { text, width: labelWidth });
    }
    return result;
  }, [placed, transform, width, selected, formatPrice]);

  const selectedPlace = placed.find((place) => place.code === selected) ?? null;
  const transition = dragging ? "none" : "transform 350ms ease";
  // Dots first, then labels; within each the cheapest last, so it ends up on top.
  const drawn = [...placed].reverse();
  drawn.sort((a, b) => Number(labels.has(a.code)) - Number(labels.has(b.code)));

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative overflow-hidden rounded-2xl" style={{ background: "var(--map-ocean)" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className={`block h-auto w-full touch-pan-y select-none ${transform.k > 1 ? "cursor-grab" : ""}`}
          role="img"
          aria-label="World map of fares from Munich. The list view has the same destinations."
          {...pointerHandlers}
          onClick={() => {
            if (!wasDragged()) onSelect(null);
          }}
        >
          <g
            transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}
            style={{ transition }}
          >
            <path d={WORLD.sphere} fill="var(--map-ocean)" />
            {WORLD.shapes.map((shape, index) => (
              <path
                key={`${shape.key}-${index}`}
                d={shape.d}
                fill="color-mix(in srgb, var(--muted) 16%, var(--sev-none))"
                stroke="var(--map-edge)"
                strokeWidth={0.7}
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {scale > 0 && MUNICH ? (
              <g transform={`translate(${MUNICH.x} ${MUNICH.y}) scale(${1 / scale})`} style={{ transition }}>
                <circle r={5} fill="var(--map-home)" stroke="var(--surface-strong)" strokeWidth={1.5} />
                <title>Munich</title>
              </g>
            ) : null}

            {scale > 0
              ? drawn.map((place) => {
                  const label = labels.get(place.code);
                  const color = priceColor(place.price, limits);
                  return (
                    <g
                      key={place.code}
                      transform={`translate(${place.x} ${place.y}) scale(${1 / scale})`}
                      style={{ transition }}
                      className="cursor-pointer"
                      onClick={(event) => {
                        // Keep the click from reaching the svg, which would clear the selection.
                        event.stopPropagation();
                        if (!wasDragged()) onSelect(place.code);
                      }}
                    >
                      <title>
                        {`${place.name}: ${formatPrice(place.price)}${place.warning ? ", travel warning" : ""}`}
                      </title>
                      {label ? (
                        <>
                          <rect
                            x={-label.width / 2}
                            y={-LABEL_HEIGHT / 2}
                            width={label.width}
                            height={LABEL_HEIGHT}
                            rx={LABEL_HEIGHT / 2}
                            fill={place.code === selected ? "var(--foreground)" : "var(--surface-strong)"}
                            stroke={color}
                            strokeWidth={1.5}
                          />
                          {place.warning ? (
                            <path
                              d={WARNING_SIGN}
                              transform={`translate(${-label.width / 2 + 13} 0.5) scale(0.8)`}
                              fill="var(--danger)"
                            />
                          ) : null}
                          <text
                            x={place.warning ? SIGN_WIDTH / 2 : 0}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={11}
                            fontWeight={600}
                            fill={place.code === selected ? "var(--background)" : "var(--foreground)"}
                          >
                            {label.text}
                          </text>
                        </>
                      ) : (
                        <>
                          <circle r={TOUCH_RADIUS} fill="transparent" />
                          {place.warning ? (
                            <path
                              d={WARNING_SIGN}
                              fill={color}
                              stroke="var(--surface-strong)"
                              strokeWidth={1}
                            />
                          ) : (
                            <circle
                              r={DOT_RADIUS}
                              fill={color}
                              stroke="var(--surface-strong)"
                              strokeWidth={1}
                            />
                          )}
                        </>
                      )}
                    </g>
                  );
                })
              : null}
          </g>
        </svg>

        <MapControls onZoom={zoomBy} onReset={() => setTransform(fitPlaces(placed))} />
      </div>

      <div className="theme-subtle mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {[...limits, null].map((limit, index) => (
          <span key={index} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: PRICE_COLORS[index] }}
            />
            {limit === null
              ? limits.length > 0
                ? `over ${formatPrice(limits[limits.length - 1])}`
                : "all prices"
              : `up to ${formatPrice(limit)}`}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-[color:var(--map-home)]" />
          Munich
        </span>
        {placed.some((place) => place.warning) ? (
          <span className="flex items-center gap-1.5">
            <svg aria-hidden viewBox="-7 -7 14 13" className="h-3 w-3">
              <path d={WARNING_SIGN} fill="currentColor" />
            </svg>
            travel warning
          </span>
        ) : null}
      </div>

      {selectedPlace && popup && width > 0 ? (
        <div
          role="dialog"
          aria-label={selectedPlace.name}
          className="absolute z-20"
          style={popupStyle(selectedPlace)}
        >
          {popup}
        </div>
      ) : null}
    </div>
  );
}
