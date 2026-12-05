/**
 * "An answer changed": after each re-read of the website, the questions shoppers ask most are
 * answered again from the new pages and compared with the last read. Anything that changed
 * (a new delivery time, a price, a question that is no longer answered) is shown to the owner
 * with before and after, so a page edit never quietly changes what the chatbot tells shoppers.
 *
 * Uses page quotes only (no model calls and no message allowance), so it costs nothing to run.
 */
import { answerQuestion } from "./answers";
import { buildTrustQuestions, runTrustCheck } from "./trust-report";
import { starterQuestions } from "./page-kinds";
import type { Shop, SourcePage } from "./types";

export type AnswerSnap = { q: string; text: string; source?: string };
export type AnswerChange = {
  q: string;
  before: string;
  after: string;
  source?: string;
  kind: "changed" | "now-answered" | "no-longer-answered";
};

const MAX_QUESTIONS = 12;

function clean(text: string, max = 220) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max
    ? `${t.slice(0, max - 1).replace(/[,;:\s]+$/, "")}…`
    : t;
}

/** The same comparison key for "£5" and "£5." or a changed space. */
function key(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}£$€%]+/gu, " ")
    .trim();
}

/** The questions worth watching: the shop's starter questions, then the trust-check questions. */
export function watchedQuestions(shop: Shop, pages: SourcePage[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (q: string) => {
    const k = q.trim().toLowerCase();
    if (!k || seen.has(k) || out.length >= MAX_QUESTIONS) return;
    seen.add(k);
    out.push(q.trim());
  };
  (shop.starter_questions?.length
    ? shop.starter_questions
    : starterQuestions(pages)
  ).forEach(add);
  for (const item of buildTrustQuestions(pages, shop.catalog || []))
    if (!item.expectUnknown) add(item.q);
  return out;
}

export async function takeSnapshot(
  shop: Shop,
  pages: SourcePage[],
): Promise<AnswerSnap[]> {
  const snaps: AnswerSnap[] = [];
  for (const q of watchedQuestions(shop, pages)) {
    const answer = await answerQuestion(shop, pages, q, { searchOnly: true });
    const top = answer.sources?.[0];
    snaps.push({
      q,
      text: answer.unknown ? "" : clean(top?.quote || answer.content),
      source: answer.unknown ? undefined : top?.title,
    });
  }
  return snaps;
}

/** What changed between two reads. Questions only in one of the two are skipped. */
export function diffSnapshots(
  before: AnswerSnap[],
  after: AnswerSnap[],
): AnswerChange[] {
  const old = new Map(before.map((s) => [s.q.toLowerCase(), s]));
  const changes: AnswerChange[] = [];
  for (const now of after) {
    const was = old.get(now.q.toLowerCase());
    if (!was || key(was.text) === key(now.text)) continue;
    changes.push({
      q: now.q,
      before: was.text,
      after: now.text,
      source: now.source || was.source,
      kind: !was.text
        ? "now-answered"
        : !now.text
          ? "no-longer-answered"
          : "changed",
    });
  }
  return changes.slice(0, 8);
}

/**
 * Run after a re-read finishes: refresh the public trust report and record what changed.
 * The first read only stores the snapshot; there is nothing to compare with yet.
 */
export async function reviewAfterReread(slug: string) {
  const { getShop, getPages } = await import("./store");
  const { markSetup } = await import("./setup");
  const shop = await getShop(slug);
  if (!shop) return;
  const pages = await getPages(shop.id);
  if (!pages.length) return;
  const [snapshot, trust] = await Promise.all([
    takeSnapshot(shop, pages),
    runTrustCheck(shop, pages),
  ]);
  const previous = shop.setup?.answer_snapshot;
  const changes = previous?.length ? diffSnapshots(previous, snapshot) : [];
  await markSetup(shop, {
    answer_snapshot: snapshot,
    trust_report: trust,
    // New changes replace older unreviewed ones; a quiet re-read keeps what is still unreviewed.
    ...(changes.length
      ? { answer_changes: changes, answer_changes_at: new Date().toISOString() }
      : {}),
  });
}
