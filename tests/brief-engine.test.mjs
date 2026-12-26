import assert from "node:assert/strict";
import test from "node:test";
import { calculateBrief } from "../src/lib/brief-engine.ts";

const date = "2026-12-17";
const instrument = { symbol: "TEST", name: "Test Instrument", sector: "Test" };

function makeRows({
  currentClose,
  previousClose = 100,
  currentVolume = 100,
  averageVolume = 100,
  historyCount = 21,
  low = 90,
  high = 110,
}) {
  const previousCount = historyCount - 1;
  const rows = Array.from({ length: previousCount }, (_, index) => {
    const close =
      index === previousCount - 1
        ? previousClose
        : index === previousCount - 2
          ? high
          : low + ((high - low) * ((index * 7) % 19)) / 19;
    const rowDate = new Date(Date.UTC(2026, 10, 27 + index)).toISOString().slice(0, 10);
    return {
      date: rowDate,
      symbol: "TEST",
      name: instrument.name,
      sector: instrument.sector,
      open: close,
      high: close + 1,
      low: close - 1,
      close,
      volume: averageVolume,
    };
  });
  rows.push({
    date,
    symbol: "TEST",
    name: instrument.name,
    sector: instrument.sector,
    open: currentClose,
    high: currentClose + 1,
    low: currentClose - 1,
    close: currentClose,
    volume: currentVolume,
  });
  return rows;
}

test("applies inclusive movement and volume thresholds and excludes today's close from the range", () => {
  const result = calculateBrief(
    makeRows({ currentClose: 105, currentVolume: 200 }),
    [instrument],
    ["TEST"],
    date,
  );
  const [row] = result.rows;

  assert.equal(row.dayChangePct, 5);
  assert.equal(row.volumeRatio, 2);
  assert.equal(row.previousHigh, 110);
  assert.equal(row.previousLow, 90);
  assert.deepEqual(
    row.flags.map(({ label, level }) => [label, level]),
    [["Large move", "Critical"], ["Volume spike", "Caution"]],
  );
});

test("uses Caution for a 2% move below the Critical threshold", () => {
  const result = calculateBrief(
    makeRows({ currentClose: 102, currentVolume: 150 }),
    [instrument],
    ["TEST"],
    date,
  );

  assert.deepEqual(
    result.rows[0].flags.map(({ label, level }) => [label, level]),
    [["Notable move", "Caution"]],
  );
});

test("marks a 20-row history insufficient and suppresses all flags", () => {
  const result = calculateBrief(
    makeRows({ currentClose: 120, currentVolume: 500, historyCount: 20 }),
    [instrument],
    ["TEST"],
    date,
  );

  assert.equal(result.rows[0].status, "insufficient-history");
  assert.deepEqual(result.rows[0].flags, []);
  assert.equal(result.rows[0].close, null);
});

test("orders rows by highest flag level, then absolute day change", () => {
  const rows = [
    ...makeRows({ currentClose: 101 }),
    ...makeRows({ currentClose: 104, previousClose: 100 }).map((row) => ({
      ...row,
      symbol: "CAUTION",
      name: "Caution Instrument",
    })),
    ...makeRows({ currentClose: 105, previousClose: 100 }).map((row) => ({
      ...row,
      symbol: "CRITICAL",
      name: "Critical Instrument",
    })),
  ];
  const instruments = [
    instrument,
    { symbol: "CAUTION", name: "Caution Instrument", sector: "Test" },
    { symbol: "CRITICAL", name: "Critical Instrument", sector: "Test" },
  ];
  const result = calculateBrief(rows, instruments, ["TEST", "CAUTION", "CRITICAL"], date);

  assert.deepEqual(result.rows.map((row) => row.symbol), ["CRITICAL", "CAUTION", "TEST"]);
});
