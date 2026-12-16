// Number and date formats shared by the chart widgets. Days are YYYY-MM-DD.

export function formatPct(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

/** Text colour of a change: green when up, red when down. */
export function changeColor(value: number) {
  return value > 0
    ? "text-[color:var(--success)]"
    : value < 0
      ? "text-[color:var(--danger)]"
      : "theme-muted";
}

export function formatYearTick(day: string) {
  return day.slice(0, 4);
}

export function formatMonthTick(day: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(`${day}T00:00:00`));
}

export function formatTooltipDay(day: string) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${day}T00:00:00`));
}
