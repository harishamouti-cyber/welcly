#!/usr/bin/env node
/**
 * Live speed check. Asks a deployed Welcly real questions on the sample shop and fails (exit 1)
 * when it is slower than the limits below. Runs after every deploy (.github/workflows/speed.yml)
 * and by hand: `npm run speed -- https://welcly.vercel.app`.
 *
 *   wake        the wake-up ping the widget sends when the bubble is opened
 *   typing      a new question: the typing signal reaches the visitor
 *   new         a new question: the whole checked answer (depends on the AI model)
 *   remembered  the same question typed differently, answered from the answer memory
 */
const base = (process.argv[2] || process.env.SPEED_URL || "https://welcly.vercel.app").replace(/\/$/, "");
const slug = process.env.SPEED_SHOP || "northbank-coffee";
const LIMITS_MS = {
  wake: Number(process.env.SPEED_WAKE_MS) || 3000,
  typing: Number(process.env.SPEED_TYPING_MS) || 3000,
  new: Number(process.env.SPEED_NEW_MS) || 40000,
  remembered: Number(process.env.SPEED_REMEMBERED_MS) || 2500,
};
const QUESTIONS = [
  "Do you ship to Canada?",
  "Can I return something?",
  "Are dogs welcome?",
  "What are your opening hours?",
  "How much is delivery in the UK?",
];

async function ask(message) {
  const t = performance.now();
  const res = await fetch(`${base}/api/shops/${slug}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream", Origin: base },
    body: JSON.stringify({ message, lang: "en" }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok || !res.body) throw new Error(`chat answered HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let typing = 0;
  let firstWords = 0;
  let content = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const frames = buf.split("\n\n");
    buf = frames.pop() || "";
    for (const f of frames) {
      const ev = f.match(/^event:\s*(.+)$/m)?.[1];
      const now = performance.now() - t;
      if (ev === "status" && !typing) typing = now;
      if (ev === "delta" && !firstWords) firstWords = now;
      if (ev === "error") throw new Error(f.match(/^data:\s*(.+)$/m)?.[1] || "chat error");
      if (ev === "done") content = JSON.parse(f.match(/^data:\s*(.+)$/m)?.[1] || "{}").content || "";
    }
  }
  return { typing, firstWords, total: performance.now() - t, content };
}

async function run() {
  const rows = [];
  const check = (name, ms, limit) => rows.push({ name, ms: Math.round(ms), limit, ok: ms <= limit });

  let t = performance.now();
  const wake = await fetch(`${base}/api/shops/${slug}/chat`, { signal: AbortSignal.timeout(30000) });
  check("wake", performance.now() - t, LIMITS_MS.wake);
  if (wake.status >= 400) throw new Error(`wake-up ping answered HTTP ${wake.status}`);

  const q = QUESTIONS[Math.floor(Date.now() / 60000) % QUESTIONS.length];
  const first = await ask(q);
  check("typing", first.typing, LIMITS_MS.typing);
  check("new", first.total, LIMITS_MS.new);
  if (!first.content) throw new Error("the answer was empty");

  const again = await ask(`  ${q.toLowerCase().replace(/[?.!]/g, "")} `);
  check("remembered", again.total, LIMITS_MS.remembered);
  if (again.content !== first.content) rows.push({ name: "remembered matches", ms: 0, limit: 0, ok: false });

  return rows;
}

let rows;
for (let attempt = 1; attempt <= 2; attempt++) {
  try {
    rows = await run();
    if (rows.every((r) => r.ok)) break;
  } catch (error) {
    rows = [{ name: `error: ${error.message}`, ms: 0, limit: 0, ok: false }];
  }
  if (attempt === 1) console.log("Slower than the limit or failed; one retry, since networks have bad seconds.");
}
console.log(`Speed check on ${base} (${slug})`);
for (const r of rows) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(20)} ${r.limit ? `${r.ms} ms (limit ${r.limit} ms)` : ""}`);
process.exit(rows.every((r) => r.ok) ? 0 : 1);
