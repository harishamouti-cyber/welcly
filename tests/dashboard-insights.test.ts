import test from "node:test";
import assert from "node:assert/strict";
import { busiestWindow, changeLabel, hourCounts, weekCompare } from "../src/lib/insights";
import { csvCell, toCsv } from "../src/lib/csv";

const DAY = 86_400_000;
const now = Date.parse("2026-12-05T12:00:00Z");
const ago = (d: number) => new Date(now - d * DAY).toISOString();

test("weekCompare splits the last 7 days from the 7 before", () => {
  const c = weekCompare([ago(1), ago(2), ago(6.9), ago(8), ago(20), "nope"], now);
  assert.deepEqual(c, { thisWeek: 3, lastWeek: 1, change: 2 });
});

test("changeLabel says it plainly and stays quiet without data", () => {
  assert.equal(changeLabel({ thisWeek: 0, lastWeek: 0, change: 0 }), null);
  assert.equal(changeLabel({ thisWeek: 3, lastWeek: 3, change: 0 }), "Same as last week");
  assert.equal(changeLabel({ thisWeek: 3, lastWeek: 0, change: 3 }), "Up from 0 last week");
  assert.equal(changeLabel({ thisWeek: 6, lastWeek: 4, change: 2 }), "Up 50% on last week");
  assert.equal(changeLabel({ thisWeek: 1, lastWeek: 4, change: -3 }), "Down 75% on last week");
});

test("hourCounts and busiestWindow find the busy run of hours", () => {
  const utc = (d: Date) => d.getUTCHours();
  const counts = hourCounts(
    ["2026-12-01T14:10:00Z", "2026-12-01T15:30:00Z", "2026-12-02T15:05:00Z", "2026-12-02T03:00:00Z"],
    utc,
  );
  assert.equal(counts[15], 2);
  assert.equal(counts.reduce((a, b) => a + b, 0), 4);
  assert.equal(busiestWindow(counts), "1pm–4pm");
  assert.equal(busiestWindow(Array(24).fill(0)), null);
});

test("csvCell quotes values and defuses spreadsheet formulas", () => {
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell("=HYPERLINK(1)"), `"'=HYPERLINK(1)"`);
  assert.equal(csvCell("-2+3"), `"'-2+3"`);
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell(true), '"true"');
  assert.ok(toCsv([["a", "b"]]).startsWith("﻿"));
});
