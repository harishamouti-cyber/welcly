import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { adminDb } from "./supabase";
import { hasDatabase, requireStorage } from "./config";
import { answerQuestion } from "./answers";
import { getPages, getShop } from "./store";
import { markSetup } from "./setup";
import { HttpError } from "./security";
import type { Answer, Shop } from "./types";

/**
 * Answer tests: questions the owner saves with what a good answer looks like.
 * They run on demand and after every resync, and never count against the
 * monthly message allowance.
 */
export type AnswerTest = {
  id: string;
  shop_id: string;
  question: string;
  /** Text the answer must contain (case-insensitive). Empty: any grounded answer passes. */
  expect: string;
  /** The test passes only when the chatbot says it does not know. */
  expect_unknown: boolean;
  last_status: "pass" | "fail" | null;
  last_answer: string | null;
  last_run_at: string | null;
  created_at: string;
};

export const MAX_TESTS = 25;

const file = path.join(process.cwd(), ".data", "welcly-tests.json");
let queue: Promise<unknown> = Promise.resolve();

async function local<T>(fn: (rows: AnswerTest[]) => T, write = false): Promise<T> {
  requireStorage();
  const job = queue.then(async () => {
    let rows: AnswerTest[] = [];
    try {
      rows = JSON.parse(await readFile(file, "utf8"));
    } catch {
      rows = [];
    }
    const result = fn(rows);
    if (write) {
      await mkdir(path.dirname(file), { recursive: true });
      const temp = `${file}.${randomUUID()}.tmp`;
      await writeFile(temp, JSON.stringify(rows), { mode: 0o600 });
      await rename(temp, file);
    }
    return result;
  });
  queue = job.catch(() => undefined);
  return job;
}

function check(error: { message: string } | null) {
  if (error) {
    console.error("Welcly answer tests failed:", error.message);
    throw new Error("The chatbot service is temporarily unavailable.");
  }
}

export async function listTests(shopId: string): Promise<AnswerTest[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("answer_tests")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: true });
    check(error);
    return (data || []) as AnswerTest[];
  }
  return local((rows) => rows.filter((r) => r.shop_id === shopId));
}

export async function addTest(input: {
  shopId: string;
  question: string;
  expect: string;
  expectUnknown: boolean;
}): Promise<AnswerTest> {
  const existing = await listTests(input.shopId);
  if (existing.length >= MAX_TESTS)
    throw new HttpError(400, `You can save up to ${MAX_TESTS} tests per chatbot.`);
  const row: AnswerTest = {
    id: randomUUID(),
    shop_id: input.shopId,
    question: input.question,
    expect: input.expectUnknown ? "" : input.expect,
    expect_unknown: input.expectUnknown,
    last_status: null,
    last_answer: null,
    last_run_at: null,
    created_at: new Date().toISOString(),
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("answer_tests").insert(row);
    check(error);
    return row;
  }
  await local((rows) => {
    rows.push(row);
  }, true);
  return row;
}

export async function deleteTest(shopId: string, id: string) {
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("answer_tests")
      .delete()
      .eq("shop_id", shopId)
      .eq("id", id);
    check(error);
    return;
  }
  await local((rows) => {
    const i = rows.findIndex((r) => r.shop_id === shopId && r.id === id);
    if (i >= 0) rows.splice(i, 1);
  }, true);
}

/** The visible text of an answer, including product card titles and prices. */
function answerText(answer: Answer) {
  return [
    answer.content,
    ...(answer.cards || []).map((c) => [c.title, c.price].filter(Boolean).join(" ")),
  ].join("\n");
}

/** Pure check, so it can be unit tested without a model. */
export function judgeAnswer(
  test: Pick<AnswerTest, "expect" | "expect_unknown">,
  answer: Pick<Answer, "content" | "unknown" | "cards">,
): "pass" | "fail" {
  if (test.expect_unknown) return answer.unknown ? "pass" : "fail";
  if (answer.unknown) return "fail";
  const want = test.expect.trim().toLowerCase();
  if (!want) return "pass";
  const squash = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
  return squash(answerText(answer as Answer)).includes(squash(want)) ? "pass" : "fail";
}

async function saveResult(test: AnswerTest) {
  const patch = {
    last_status: test.last_status,
    last_answer: test.last_answer,
    last_run_at: test.last_run_at,
  };
  if (hasDatabase) {
    const { error } = await adminDb()
      .from("answer_tests")
      .update(patch)
      .eq("id", test.id)
      .eq("shop_id", test.shop_id);
    check(error);
    return;
  }
  await local((rows) => {
    const row = rows.find((r) => r.id === test.id);
    if (row) Object.assign(row, patch);
  }, true);
}

/** Runs every saved test against the chatbot as it is now. Does not use the message allowance. */
export async function runTests(shop: Shop): Promise<AnswerTest[]> {
  const tests = await listTests(shop.id);
  if (!tests.length) return [];
  const pages = await getPages(shop.id);
  const ran: AnswerTest[] = [];
  for (const test of tests) {
    let answer: Answer;
    try {
      answer = await answerQuestion(shop, pages, test.question);
    } catch {
      answer = { content: "The chatbot could not answer.", sources: [], unknown: true };
    }
    const next: AnswerTest = {
      ...test,
      last_status: judgeAnswer(test, answer),
      last_answer: answerText(answer).slice(0, 600),
      last_run_at: new Date().toISOString(),
    };
    await saveResult(next);
    ran.push(next);
  }
  await recordRun(shop, ran).catch(() => undefined);
  return ran;
}

/** Adds this run to the shop's short test history (kept to the last 20 runs). */
async function recordRun(shop: Shop, ran: AnswerTest[]) {
  const fresh = (await getShop(shop.slug).catch(() => null)) || shop;
  const runs = [
    ...(fresh.setup?.test_runs || []),
    {
      at: new Date().toISOString(),
      passed: ran.filter((t) => t.last_status === "pass").length,
      total: ran.length,
    },
  ].slice(-20);
  await markSetup(fresh, { test_runs: runs });
}

/** "Passing in every one of the last 6 runs, since 2 Dec", or null when there is no streak. */
export function testStreak(runs: { at: string; passed: number; total: number }[] = []) {
  let n = 0;
  for (let i = runs.length - 1; i >= 0; i--) {
    const r = runs[i];
    if (r.total > 0 && r.passed === r.total) n++;
    else break;
  }
  if (!n) return null;
  return { runs: n, since: runs[runs.length - n].at };
}
