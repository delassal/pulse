// World geometry shared by the travel and the flights map.

import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldAtlas from "world-atlas/countries-110m.json";

export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 500;

// Shapes in the atlas without an ISO numeric id.
const ALIAS_KEYS: Record<string, string> = {
  Somaliland: "706",
  "N. Cyprus": "196",
  Kosovo: "XK",
};

export interface MapShape {
  key: string;
  d: string;
  bounds: [[number, number], [number, number]];
}

const projection = geoNaturalEarth1().fitExtent(
  [
    [6, 6],
    [MAP_WIDTH - 6, MAP_HEIGHT - 6],
  ],
  { type: "Sphere" },
);
const pathGenerator = geoPath(projection);

/** Map position of a place given as [longitude, latitude]. */
export function projectPoint(coordinates: [number, number]): { x: number; y: number } | null {
  const point = projection(coordinates);
  return point ? { x: point[0], y: point[1] } : null;
}

function buildWorld(): { shapes: MapShape[]; sphere: string; graticule: string } {
  const topology = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
  const collection = feature(topology, topology.objects.countries) as FeatureCollection<
    Geometry,
    { name: string }
  >;

  const shapes = collection.features.map((item: Feature<Geometry, { name: string }>) => {
    const key = String(item.id ?? ALIAS_KEYS[item.properties.name] ?? item.properties.name);
    return {
      key,
      d: pathGenerator(item) ?? "",
      bounds: pathGenerator.bounds(item) as [[number, number], [number, number]],
    };
  });

  return {
    shapes,
    sphere: pathGenerator({ type: "Sphere" }) ?? "",
    graticule: pathGenerator(geoGraticule10()) ?? "",
  };
}

export const WORLD = buildWorld();
