const euro = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function formatPrice(price: number) {
  return euro.format(price);
}

/** Name of a month given as YYYY-MM. */
export function monthName(month: string, format: "short" | "long" | "narrow" = "short") {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleString("en-GB", {
    month: format,
    timeZone: "UTC",
  });
}
