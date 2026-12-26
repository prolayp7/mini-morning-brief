import { isValidDate } from "@/lib/utils";

export type FlagLevel = "Critical" | "Caution" | "Info";

export type MarketRecord = {
  date: string;
  symbol: string;
  name: string;
  sector: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type Instrument = Pick<MarketRecord, "symbol" | "name" | "sector">;

export type BriefFlag = {
  id: "large-move" | "notable-move" | "volume-spike" | "new-high" | "new-low";
  label: string;
  level: FlagLevel;
};

export type BriefRow = Instrument & {
  status: "ready" | "insufficient-history" | "no-data";
  close: number | null;
  dayChangePct: number | null;
  volumeRatio: number | null;
  previousHigh: number | null;
  previousLow: number | null;
  flags: BriefFlag[];
  group: FlagLevel | "No flags";
};

export type BriefSummary = {
  stockCount: number;
  critical: number;
  caution: number;
  info: number;
};

export type BriefResult = {
  date: string;
  dateAvailable: boolean;
  rows: BriefRow[];
  summary: BriefSummary;
};

const levelPriority: Record<FlagLevel | "No flags", number> = {
  Critical: 3,
  Caution: 2,
  Info: 1,
  "No flags": 0,
};


function isValidRecord(record: MarketRecord): boolean {
  const numbers = [record.open, record.high, record.low, record.close, record.volume];
  return (
    isValidDate(record.date) &&
    record.symbol.trim().length > 0 &&
    record.name.trim().length > 0 &&
    numbers.every(Number.isFinite) &&
    record.volume >= 0 &&
    Number.isInteger(record.volume) &&
    record.low >= 0 &&
    record.high >= record.low &&
    record.high >= record.open &&
    record.high >= record.close &&
    record.low <= record.open &&
    record.low <= record.close
  );
}

export function normalizeMarketRows(rows: readonly MarketRecord[]): MarketRecord[] {
  const byDayAndSymbol = new Map<string, MarketRecord>();

  for (const row of rows) {
    if (!isValidRecord(row)) continue;
    const key = `${row.symbol}\u0000${row.date}`;
    if (!byDayAndSymbol.has(key)) byDayAndSymbol.set(key, row);
  }

  return [...byDayAndSymbol.values()].sort(
    (left, right) =>
      left.date.localeCompare(right.date) || left.symbol.localeCompare(right.symbol),
  );
}

export function getLatestAvailableDate(rows: readonly MarketRecord[]): string | null {
  return normalizeMarketRows(rows).at(-1)?.date ?? null;
}

function flagsFor(
  dayChangePct: number,
  volumeRatio: number | null,
  close: number,
  previousHigh: number,
  previousLow: number,
): BriefFlag[] {
  const flags: BriefFlag[] = [];
  const absoluteChange = Math.abs(dayChangePct);

  if (absoluteChange >= 5) {
    flags.push({ id: "large-move", label: "Large move", level: "Critical" });
  } else if (absoluteChange >= 2) {
    flags.push({ id: "notable-move", label: "Notable move", level: "Caution" });
  }

  if (volumeRatio !== null && volumeRatio >= 2) {
    flags.push({ id: "volume-spike", label: "Volume spike", level: "Caution" });
  }
  if (close > previousHigh) {
    flags.push({ id: "new-high", label: "New 20-day high", level: "Info" });
  }
  if (close < previousLow) {
    flags.push({ id: "new-low", label: "New 20-day low", level: "Info" });
  }

  return flags;
}

function highestLevel(flags: readonly BriefFlag[]): BriefRow["group"] {
  return flags.reduce<BriefRow["group"]>(
    (highest, flag) =>
      levelPriority[flag.level] > levelPriority[highest] ? flag.level : highest,
    "No flags",
  );
}

export function calculateBrief(
  sourceRows: readonly MarketRecord[],
  instruments: readonly Instrument[],
  watchlist: readonly string[],
  date: string,
): BriefResult {
  const rows = normalizeMarketRows(sourceRows);
  const dateAvailable = rows.some((row) => row.date === date);
  const instrumentsBySymbol = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));

  const briefRows = watchlist.flatMap((symbol): BriefRow[] => {
    const instrument = instrumentsBySymbol.get(symbol);
    if (!instrument) return [];

    const history = rows.filter((row) => row.symbol === symbol && row.date <= date);
    const current = history.find((row) => row.date === date);
    if (!current) {
      return [{
        ...instrument,
        status: "no-data",
        close: null,
        dayChangePct: null,
        volumeRatio: null,
        previousHigh: null,
        previousLow: null,
        flags: [],
        group: "No flags",
      }];
    }

    const priorRows = history.filter((row) => row.date < date);
    if (priorRows.length < 20) {
      return [{
        ...instrument,
        status: "insufficient-history",
        close: null,
        dayChangePct: null,
        volumeRatio: null,
        previousHigh: null,
        previousLow: null,
        flags: [],
        group: "No flags",
      }];
    }

    const previous20 = priorRows.slice(-20);
    const previousClose = priorRows.at(-1)?.close;
    if (previousClose === undefined || previousClose <= 0) {
      return [{
        ...instrument,
        status: "insufficient-history",
        close: null,
        dayChangePct: null,
        volumeRatio: null,
        previousHigh: null,
        previousLow: null,
        flags: [],
        group: "No flags",
      }];
    }

    const averageVolume =
      previous20.reduce((total, row) => total + row.volume, 0) / previous20.length;
    const volumeRatio = averageVolume > 0 ? current.volume / averageVolume : null;
    const previousHigh = Math.max(...previous20.map((row) => row.close));
    const previousLow = Math.min(...previous20.map((row) => row.close));
    const dayChangePct = ((current.close - previousClose) / previousClose) * 100;
    const flags = flagsFor(dayChangePct, volumeRatio, current.close, previousHigh, previousLow);

    return [{
      ...instrument,
      status: "ready",
      close: current.close,
      dayChangePct,
      volumeRatio,
      previousHigh,
      previousLow,
      flags,
      group: highestLevel(flags),
    }];
  });

  briefRows.sort((left, right) => {
    const severity = levelPriority[right.group] - levelPriority[left.group];
    if (severity !== 0) return severity;
    const change =
      Math.abs(right.dayChangePct ?? 0) - Math.abs(left.dayChangePct ?? 0);
    return change || left.symbol.localeCompare(right.symbol);
  });

  const summary = briefRows.reduce<BriefSummary>(
    (counts, row) => {
      counts.stockCount += 1;
      for (const flag of row.flags) {
        if (flag.level === "Critical") counts.critical += 1;
        if (flag.level === "Caution") counts.caution += 1;
        if (flag.level === "Info") counts.info += 1;
      }
      return counts;
    },
    { stockCount: 0, critical: 0, caution: 0, info: 0 },
  );

  return { date, dateAvailable, rows: briefRows, summary };
}
