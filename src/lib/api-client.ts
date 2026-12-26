import { isRecord } from "@/lib/utils";

export type ApiInstrument = {
  id: number;
  name: string;
  symbol: string;
  isActive: boolean;
  sector?: string;
};

export type ApiWatchlist = {
  id: number;
  name: string;
  description: string;
  instruments: {
    instrumentId: number;
    instrument: ApiInstrument;
  }[];
};

export type ApiBriefFlag = {
  name: string;
  level: "Critical" | "Caution" | "Info";
};

export type ApiBriefCard = {
  symbol: string;
  name: string;
  status: "ready" | "insufficient-history" | "no-data";
  message: string;
  flags: ApiBriefFlag[];
  dayChangePercent: number | null;
  close: number | null;
  volumeRatio: number | null;
  previousHigh: number | null;
  previousLow: number | null;
  group: "Critical" | "Caution" | "Info" | "No flags";
};

export type ApiBriefResponse = {
  date: string;
  dateAvailable: boolean;
  cards: ApiBriefCard[];
  summary: {
    stockCount: number;
    critical: number;
    caution: number;
    info: number;
  };
};

function isApiInstrument(value: unknown): value is ApiInstrument {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.name === "string" &&
    typeof value.symbol === "string" &&
    typeof value.isActive === "boolean"
  );
}

function isApiWatchlist(value: unknown): value is ApiWatchlist {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    Array.isArray(value.instruments) &&
    value.instruments.every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.instrumentId === "number" &&
        isApiInstrument(entry.instrument),
    )
  );
}

function isApiBriefCard(value: unknown): value is ApiBriefCard {
  return (
    isRecord(value) &&
    typeof value.symbol === "string" &&
    typeof value.name === "string" &&
    ["ready", "insufficient-history", "no-data"].includes(
      String(value.status),
    ) &&
    typeof value.message === "string" &&
    Array.isArray(value.flags) &&
    value.flags.every(
      (flag) =>
        isRecord(flag) &&
        typeof flag.name === "string" &&
        ["Critical", "Caution", "Info"].includes(String(flag.level)),
    ) &&
    (typeof value.dayChangePercent === "number" ||
      value.dayChangePercent === null) &&
    (typeof value.close === "number" || value.close === null) &&
    (typeof value.volumeRatio === "number" || value.volumeRatio === null) &&
    (typeof value.previousHigh === "number" || value.previousHigh === null) &&
    (typeof value.previousLow === "number" || value.previousLow === null) &&
    ["Critical", "Caution", "Info", "No flags"].includes(
      String(value.group),
    )
  );
}

function isApiBriefResponse(value: unknown): value is ApiBriefResponse {
  return (
    isRecord(value) &&
    typeof value.date === "string" &&
    typeof value.dateAvailable === "boolean" &&
    Array.isArray(value.cards) &&
    value.cards.every(isApiBriefCard) &&
    isRecord(value.summary) &&
    typeof value.summary.stockCount === "number" &&
    typeof value.summary.critical === "number" &&
    typeof value.summary.caution === "number" &&
    typeof value.summary.info === "number"
  );
}

function getApiErrorMessage(payload: unknown, status: number): string {
  if (isRecord(payload) && typeof payload.message === "string") {
    return payload.message;
  }
  if (
    isRecord(payload) &&
    Array.isArray(payload.message) &&
    payload.message.every((item) => typeof item === "string")
  ) {
    return payload.message.join(" ");
  }
  return `The API request failed (HTTP ${status}).`;
}

async function requestApi<T>(
  url: string,
  isExpected: (value: unknown) => value is T,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(getApiErrorMessage(payload, response.status));
  }
  if (!isExpected(payload)) {
    throw new Error("The API returned data in an unexpected format.");
  }
  return payload;
}

function isInstrumentList(value: unknown): value is ApiInstrument[] {
  return Array.isArray(value) && value.every(isApiInstrument);
}

function isWatchlistList(value: unknown): value is ApiWatchlist[] {
  return Array.isArray(value) && value.every(isApiWatchlist);
}

export function getInstruments(): Promise<ApiInstrument[]> {
  return requestApi("/api/instruments", isInstrumentList);
}

export function getWatchlists(): Promise<ApiWatchlist[]> {
  return requestApi("/api/watchlists", isWatchlistList);
}

export function createWatchlist(
  name: string,
  description: string,
): Promise<ApiWatchlist> {
  return requestApi("/api/watchlists", isApiWatchlist, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, description }),
  });
}

export function updateWatchlistInstruments(
  watchlistId: number,
  instrumentIds: number[],
): Promise<ApiWatchlist> {
  return requestApi(
    `/api/watchlists/${encodeURIComponent(watchlistId)}/instruments`,
    isApiWatchlist,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ instrumentIds }),
    },
  );
}

export function getBrief(
  watchlistId: number,
  date?: string,
): Promise<ApiBriefResponse> {
  const query = new URLSearchParams({ watchlistId: String(watchlistId) });
  if (date) query.set("date", date);
  return requestApi(`/api/brief?${query}`, isApiBriefResponse);
}
