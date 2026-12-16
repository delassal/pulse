import type { OccupancyLevel } from "@/types";

// Shared by the gym and the pool widget.

export const LEVEL_COLOR: Record<OccupancyLevel, string> = {
  LOW: "var(--success)",
  MEDIUM: "var(--warning)",
  HIGH: "var(--danger)",
};

export const LEVEL_LABEL: Record<OccupancyLevel, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};
