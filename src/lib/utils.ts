
export { cn } from "cn"

export function getApiUrl(path: string) {
  const baseUrl = process.env.MMB_API_URL ?? "http://localhost:3000";
  return `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}


export function formatChange(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export function formatVolumeRatio(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)}×`;
}

export function formatDate(value: string): string {
  if (!value) return "No date available";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed.";
}