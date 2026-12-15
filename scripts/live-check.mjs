#!/usr/bin/env node
/**
 * Daily live check. Asks the live sample shop 5 real questions and sends it one product photo,
 * and fails (exit 1) when an answer is missing its fact, says it doesn't know, or is too slow.
 * Runs every morning (.github/workflows/live-check.yml); GitHub emails the owner on a failure.
 *   node scripts/live-check.mjs [https://welcly.vercel.app]
 */
import { readFileSync } from "node:fs";

const base = (process.argv[2] || process.env.LIVE_URL || "https://welcly.vercel.app").replace(/\/$/, "");
const slug = process.env.LIVE_SHOP || "northbank-coffee";
const SLOW_MS = Number(process.env.LIVE_SLOW_MS) || 20000;
const headers = { "Content-Type": "application/json", Origin: base };
const CASES = [
  ["Do you ship to Canada?", /£12/],
  ["Are dogs welcome in the café?", /welcome/i],
  ["What are your opening hours?", /8am|8 am/i],
  ["Is oat milk extra?", /oat/i],
  ["Can I return a bag of coffee?", /unopened/i],
];

async function post(path, body) {
  const t0 = Date.now();
  const res = await fetch(`${base}/api/shops/${slug}/${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  return { ms: Date.now() - t0, status: res.status, json };
}

const problems = [];
for (const [q, want] of CASES) {
  const r = await post("chat", { message: q });
  const text = String(r.json.content || "");
  const ok = r.status === 200 && !r.json.unknown && want.test(text) && r.ms < SLOW_MS;
  console.log(`${ok ? "ok  " : "FAIL"} ${(r.ms / 1000).toFixed(1)}s  ${q} -> ${text.replace(/\n/g, " ").slice(0, 100)}`);
  if (!ok) problems.push(q);
}

const image = `data:image/jpeg;base64,${readFileSync(new URL("../tests/fixtures/enamel-mug.jpg", import.meta.url)).toString("base64")}`;
const photo = await post("photo", { image });
let photoOk = photo.status === 200 && photo.json.photo_id;
if (photoOk) {
  const r = await post("chat", { message: "Do you have this?", photo_id: photo.json.photo_id });
  photoOk = /enamel mug/i.test(String(r.json.content || "")) && r.ms + photo.ms < SLOW_MS * 2;
  console.log(`${photoOk ? "ok  " : "FAIL"} ${((photo.ms + r.ms) / 1000).toFixed(1)}s  photo of the mug -> ${String(r.json.content || "").slice(0, 100)}`);
} else console.log(`FAIL photo upload -> ${photo.status} ${JSON.stringify(photo.json).slice(0, 120)}`);
if (!photoOk) problems.push("photo");

if (problems.length) {
  console.error(`\n${problems.length} live check(s) failed: ${problems.join(" | ")}`);
  process.exit(1);
}
console.log("\nAll live checks passed.");
