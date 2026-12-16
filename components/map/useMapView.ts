import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { MAP_HEIGHT, MAP_WIDTH } from "@/components/map/world";

export interface Transform {
  k: number;
  x: number;
  y: number;
}

/** A position in untransformed map units. */
export interface MapPoint {
  x: number;
  y: number;
}

export const IDENTITY: Transform = { k: 1, x: 0, y: 0 };
const MAX_ZOOM = 10;

const POPUP_WIDTH = 296;
const POPUP_GAP = 10;

export function clampTransform(t: Transform): Transform {
  const k = Math.min(MAX_ZOOM, Math.max(1, t.k));
  const minX = MAP_WIDTH - MAP_WIDTH * k;
  const minY = MAP_HEIGHT - MAP_HEIGHT * k;
  return {
    k,
    x: Math.min(0, Math.max(minX, t.x)),
    y: Math.min(0, Math.max(minY, t.y)),
  };
}

/** Zooms so that the box fills `share` of the map, but no closer than `maxZoom`. */
export function fitBox(
  [[x0, y0], [x1, y1]]: [[number, number], [number, number]],
  share: number,
  maxZoom: number,
): Transform {
  const k = Math.min(maxZoom, share / Math.max((x1 - x0) / MAP_WIDTH, (y1 - y0) / MAP_HEIGHT));
  return clampTransform({
    k,
    x: MAP_WIDTH / 2 - ((x0 + x1) / 2) * k,
    y: MAP_HEIGHT / 2 - ((y0 + y1) / 2) * k,
  });
}

/** Zoom, pan and popup placement for an svg of MAP_WIDTH x MAP_HEIGHT units. */
export function useMapView(initial: Transform = IDENTITY) {
  const [transform, setTransform] = useState<Transform>(initial);
  const [dragging, setDragging] = useState(false);
  const [width, setWidth] = useState(0);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function zoomBy(factor: number) {
    setTransform((current) => {
      const k = current.k * factor;
      const cx = MAP_WIDTH / 2;
      const cy = MAP_HEIGHT / 2;
      return clampTransform({
        k,
        x: cx - ((cx - current.x) / current.k) * k,
        y: cy - ((cy - current.y) / current.k) * k,
      });
    });
  }

  function toSvgUnits(dx: number, dy: number) {
    const rect = svgRef.current?.getBoundingClientRect();
    const scale = rect && rect.width > 0 ? MAP_WIDTH / rect.width : 1;
    return { dx: dx * scale, dy: dy * scale };
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    dragRef.current = { x: event.clientX, y: event.clientY, moved: false };
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag || transform.k === 1) return;
    const { dx, dy } = toSvgUnits(event.clientX - drag.x, event.clientY - drag.y);
    if (Math.abs(dx) + Math.abs(dy) < 3 && !drag.moved) return;
    if (!drag.moved) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    setTransform((current) => clampTransform({ ...current, x: current.x + dx, y: current.y + dy }));
  }

  function onPointerUp() {
    setDragging(false);
    // Keep the flag until the click handler has run, then clear it.
    setTimeout(() => {
      dragRef.current = null;
    }, 0);
  }

  /** True while a click event is really the end of a drag. */
  function wasDragged() {
    return dragRef.current?.moved ?? false;
  }

  /** Map position of a mouse event. */
  function pointAt(event: { clientX: number; clientY: number }): MapPoint | null {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const scale = MAP_WIDTH / rect.width;
    return {
      x: ((event.clientX - rect.left) * scale - transform.x) / transform.k,
      y: ((event.clientY - rect.top) * scale - transform.y) / transform.k,
    };
  }

  /** Places a popup next to a map position, so it follows zoom and pan. */
  function popupStyle(anchor: MapPoint | null): CSSProperties {
    const popupWidth = Math.min(POPUP_WIDTH, width - 16);
    const mapHeight = (width * MAP_HEIGHT) / MAP_WIDTH;
    const transition = dragging ? "none" : "left 350ms ease, top 350ms ease";

    // On phones the map is too small to place the popup beside a place; dock it below.
    if (width < 480) {
      return { width: width - 16, left: 8, top: mapHeight + 8 };
    }

    if (!anchor) {
      return { width: popupWidth, left: (width - popupWidth) / 2, top: 8, transition };
    }

    const scale = width / MAP_WIDTH;
    const x = (anchor.x * transform.k + transform.x) * scale;
    const y = Math.min(mapHeight, Math.max(0, (anchor.y * transform.k + transform.y) * scale));
    // Open towards the side of the map with more room.
    const above = y > mapHeight / 2;

    return {
      width: popupWidth,
      left: Math.min(width - popupWidth - 8, Math.max(8, x - popupWidth / 2)),
      top: above ? y - POPUP_GAP : y + POPUP_GAP,
      transform: above ? "translateY(-100%)" : undefined,
      transition,
    };
  }

  return {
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
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}
