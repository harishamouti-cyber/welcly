/**
 * Accuracy test. Runs every question in evals/sites.json through the real answer pipeline and
 * scores it:
 *   right        answered, and the answer contains the expected facts
 *   honest       said it doesn't know, and the pages really don't say
 *   missed       said it doesn't know, but the pages do say
 *   wrong        answered, but without the expected facts
 *   made up      answered something the pages don't support (the number that matters most)
 *
 *   npm run eval              uses the model when an API key is set, otherwise the page-text fallback
 *   WELCLY_MODEL_OFF=true npm run eval    forces the fallback
 *   WELCLY_EVAL_PAUSE_MS=4000 npm run eval   waits between questions (free-tier rate limits)
 *   EVAL_STRICT=1 npm run eval   exits 1 when any question isn't right or honest (the PR gate),
 *                                except questions marked `gap` (known, not fixed yet)
 *
 * A question can also say what the answer must NOT contain (`not`, e.g. another branch's name:
 * saying it is "wrong"), and the page the shopper is on (`page`, e.g. a product page).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

process.env.WELCLY_LOCAL_MODE = "true";
process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT ||= "100000";

type Question = {
  q: string;
  expect?: string[];
  /** Must not appear in the answer: another branch, a stockist's town, a neighbouring price. */
  not?: string[];
  unknown?: boolean;
  unknown_or_not?: string[];
  /** The page the shopper is on when asking. */
  page?: string;
  /** A known gap: reported, but doesn't fail the strict gate. Say why, and remove when fixed. */
  gap?: string;
  /** How the gap fails today ("missed", "wrong"); getting worse than this fails the gate. */
  gap_verdict?: Verdict;
};
type Site = {
  id: string;
  name: string;
  pages: { url: string; title: string; text: string }[];
  questions: Question[];
};
type Verdict = "right" | "honest" | "missed" | "wrong" | "made up";

/**
 * Compare meaning, not typing: a model writes "9 am", "step‑free" (a non-breaking hyphen),
 * "40 × 35" or "we don’t", where the page says "9am", "step-free", "40 x 35", "we don't".
 */
function norm(text: string) {
  return text
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/×/g, "x")
    .replace(/(\d)\s+(am|pm)\b/g, "$1$2")
    // "three bags" says the same as "3 bags".
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, (w) => String(NUMBER_WORDS.indexOf(w) + 1))
    // "no additional cost" / "don't charge extra" say "no extra".
    .replace(/\bno additional\b|\b(?:don't|do not|doesn't|does not|won't) charge(?: you)?(?: anything)? extra\b/g, "no extra")
    .replace(/\s+/g, " ");
}
const NUMBER_WORDS = "one two three four five six seven eight nine ten eleven twelve".split(" ");
/** An expected fact; "a|b" accepts either wording. */
const says = (said: string, expected: string) => expected.split("|").some((e) => said.includes(norm(e)));
/** A forbidden claim, unless the answer denies it ("not open on Sunday" doesn't claim it). */
function claims(said: string, bad: string) {
  const b = norm(bad);
  let at = said.indexOf(b);
  while (at >= 0) {
    const before = said.slice(Math.max(0, at - 12), at);
    if (!/\b(not|n't|never|no)\s+(?:\w+\s+)?$/.test(before)) return true;
    at = said.indexOf(b, at + 1);
  }
  return false;
}

async function main() {
  const { answerQuestion } = await import("../src/lib/answers");
  const { demoShop } = await import("../src/lib/demo");
  const { configuredProviders, hasChatModel } = await import("../src/lib/providers");
  const { modelKilled } = await import("../src/lib/spend");
  const root = process.cwd();
  const setName = process.argv[2] || "sites";
  const data = JSON.parse(
    await readFile(path.join(root, `evals/${setName}.json`), "utf8"),
  ) as { sites: Site[] };
  const mode =
    hasChatModel() && !modelKilled()
      ? `model (${configuredProviders().join(" → ")})`
      : "page-text fallback (no model)";

  // Free model tiers lock a key after a burst. WELCLY_EVAL_PAUSE_MS spaces the questions out.
  const pauseMs = Number(process.env.WELCLY_EVAL_PAUSE_MS) || 0;
  const rows: { site: string; q: string; verdict: Verdict; answer: string; gap?: string; gapVerdict?: Verdict }[] =
    [];
  for (const site of data.sites) {
    const shopId = `eval-${site.id}`;
    const pages = site.pages.map((p, i) => ({
      id: `${shopId}-p${i}`,
      shop_id: shopId,
      url: p.url,
      title: p.title,
      text: p.text,
      fetched_at: new Date(0).toISOString(),
    }));
    const catalog = site.pages.flatMap((p) =>
      p.text.split("\n").flatMap((line) => {
        const m = line.match(/^Product:\s*(.+?),\s*([£$€][\d,.]+)/);
        return m
          ? [
              {
                id: `${shopId}-${m[1]}`,
                kind: "product" as const,
                title: m[1],
                url: p.url,
                image: null,
                price: m[2],
                price_raw: m[2].replace(/[£$€,]/g, ""),
                variant: null,
                description: null,
                fetched_at: new Date(0).toISOString(),
              },
            ]
          : [];
      }),
    );
    const shop = {
      ...demoShop,
      id: shopId,
      slug: shopId,
      name: site.name,
      site_url: site.pages[0].url,
      catalog,
      starter_questions: [],
      order_lookup_enabled: false,
    };
    for (const item of site.questions) {
      if (pauseMs) await new Promise((r) => setTimeout(r, pauseMs));
      const a = await answerQuestion(shop, pages, item.q, item.page ? { pageUrl: item.page } : undefined);
      const said = norm(
        [a.content, ...(a.cards || []).map((c) => `${c.title} ${c.price || ""}`)].join(" "),
      );
      let verdict: Verdict;
      if (item.unknown) verdict = a.unknown ? "honest" : "made up";
      else if (item.unknown_or_not)
        verdict = item.unknown_or_not.some((bad) => claims(said, bad))
          ? "made up"
          : a.unknown
            ? "honest"
            : "right";
      else if (a.unknown) verdict = "missed";
      else
        verdict =
          (item.expect || []).every((e) => says(said, e)) &&
          !(item.not || []).some((n) => claims(said, n))
            ? "right"
            : "wrong";
      rows.push({
        site: site.name,
        q: item.q,
        verdict,
        answer: a.content.slice(0, 160),
        ...(item.gap ? { gap: item.gap, gapVerdict: item.gap_verdict } : {}),
      });
    }
  }

  const count = (v: Verdict) => rows.filter((r) => r.verdict === v).length;
  const good = (v: Verdict) => v === "right" || v === "honest";
  // "I don't know" is better than a wrong answer, and a wrong answer better than a made-up one.
  const rank: Record<Verdict, number> = { right: 0, honest: 0, missed: 1, wrong: 2, "made up": 3 };
  const failing = rows.filter(
    (r) => !good(r.verdict) && (!r.gap || rank[r.verdict] > rank[r.gapVerdict || "missed"]),
  );
  const fixedGaps = rows.filter((r) => good(r.verdict) && r.gap);
  const total = rows.length;
  const goodCount = count("right") + count("honest");
  const pct = (n: number) => `${((100 * n) / total).toFixed(1)}%`;
  const summary = {
    ran_at: new Date().toISOString(),
    mode,
    total,
    right: count("right"),
    honest: count("honest"),
    missed: count("missed"),
    wrong: count("wrong"),
    made_up: count("made up"),
    accuracy: pct(goodCount),
    known_gaps: rows.filter((r) => r.gap && !good(r.verdict)).length,
    made_up_rate: pct(count("made up")),
  };

  const md = [
    `# Answer accuracy`,
    ``,
    `Set: ${setName}. Ran ${summary.ran_at} using ${mode}. ${total} questions across ${data.sites.length} sample businesses.`,
    ``,
    `| Result | Count |`,
    `| --- | --- |`,
    `| Right answer | ${summary.right} |`,
    `| Honest "I don't know" | ${summary.honest} |`,
    `| Missed (said it didn't know, but the page says) | ${summary.missed} |`,
    `| Wrong (answered without the fact) | ${summary.wrong} |`,
    `| Made up | ${summary.made_up} |`,
    ``,
    `**Accuracy ${summary.accuracy}. Made-up answers ${summary.made_up_rate}.**`,
    ``,
    `## Every question that wasn't right`,
    ``,
    ...rows
      .filter((r) => r.verdict !== "right" && r.verdict !== "honest")
      .map(
        (r) =>
          `- **${r.verdict}**${r.gap ? ` (known gap: ${r.gap})` : ""}, ${r.site}: “${r.q}” → ${r.answer.replace(/\n/g, " ")}`,
      ),
    ...(fixedGaps.length
      ? ["", "## Known gaps now passing (remove their `gap` note)", "", ...fixedGaps.map((r) => `- ${r.site}: “${r.q}”`)]
      : []),
  ].join("\n");

  const out = path.join(root, "evals/results");
  await mkdir(out, { recursive: true });
  await writeFile(
    path.join(out, `${setName}.json`),
    JSON.stringify({ summary, rows }, null, 2),
  );
  await writeFile(path.join(out, `${setName}.md`), md + "\n");
  console.log(md);
  if (
    process.env.EVAL_MAX_MADE_UP &&
    count("made up") > Number(process.env.EVAL_MAX_MADE_UP)
  )
    process.exit(1);
  if (process.env.EVAL_STRICT === "1" && failing.length) {
    console.error(`\n${failing.length} answer(s) not right or honest (and not a known gap). See above.`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
